// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/// @title ShopSeal - a public registry of shop UPI IDs and locations
/// @notice A shop keeps its existing UPI QR sticker. It records the UPI ID from
///         that sticker and its location here. The customer's app reads this
///         registry to check a scanned QR before paying.
///
///         Neighbour watch: the blockchain fixes who registered first. A shop that
///         registers later, close to an existing shop, can be objected to by that
///         older shop's owner during a review period. The app treats such new
///         registrations as "under review" and objected ones as untrusted.
contract ShopSeal {
    // ---------- Limits ----------
    uint256 public constant MAX_NAME_LENGTH = 64; // bytes
    uint256 public constant MAX_UPI_LENGTH = 100; // bytes
    uint256 public constant MAX_PAGE_SIZE = 100;  // shops per getShops() call

    // Coordinates are stored as degrees x 1,000,000 (6 decimal places, ~11 cm).
    int32 public constant MAX_LAT = 90_000_000;
    int32 public constant MAX_LNG = 180_000_000;

    /// @notice How long a new registration can be objected to.
    uint64 public constant REVIEW_PERIOD = 24 hours;
    /// @notice An objection is only allowed if both shops are inside this box
    ///         (micro-degrees each way, 1,000 = about 110 m of latitude).
    int32 public constant OBJECTION_BOX = 1_000;

    // ---------- Data ----------
    struct Shop {
        uint256 id;
        address owner;
        string name;
        string upiId;
        int32 lat;
        int32 lng;
        uint64 registeredAt; // unix seconds
        uint64 updatedAt;    // unix seconds of last UPI change
        bool active;
        uint256 objectedBy;  // id of the older shop that objected, 0 = none
    }

    /// @dev shopId => Shop. Ids start at 1, so id 0 means "no shop".
    mapping(uint256 => Shop) private shops;
    uint256 public shopCount;

    // ---------- Events (they form the public history) ----------
    event ShopRegistered(
        uint256 indexed shopId,
        address indexed owner,
        string name,
        string upiId,
        int32 lat,
        int32 lng
    );
    event UpiUpdated(uint256 indexed shopId, string oldUpiId, string newUpiId);
    event ShopDeactivated(uint256 indexed shopId);
    event ShopObjected(uint256 indexed shopId, uint256 indexed byShopId);

    // ---------- Errors ----------
    error EmptyName();
    error NameTooLong();
    error InvalidUpiId();
    error InvalidLocation();
    error ShopNotFound(uint256 shopId);
    error NotShopOwner();
    error ShopNotActive();
    error SameUpiId();
    error SameShop();
    error NotNewer();
    error ReviewPeriodOver();
    error TooFar();
    error AlreadyObjected();
    error ObjectedShopCannotObject();

    // ---------- Modifiers ----------
    modifier onlyShopOwner(uint256 shopId) {
        if (shopId == 0 || shopId > shopCount) revert ShopNotFound(shopId);
        if (shops[shopId].owner != msg.sender) revert NotShopOwner();
        if (!shops[shopId].active) revert ShopNotActive();
        _;
    }

    // ---------- Write functions ----------

    /// @notice Register a shop. The caller's wallet becomes the owner.
    /// @return shopId the new shop's id
    function registerShop(
        string calldata name,
        string calldata upiId,
        int32 lat,
        int32 lng
    ) external returns (uint256 shopId) {
        uint256 nameLength = bytes(name).length;
        if (nameLength == 0) revert EmptyName();
        if (nameLength > MAX_NAME_LENGTH) revert NameTooLong();
        _checkUpi(upiId);
        _checkLocation(lat, lng);

        shopId = ++shopCount;
        shops[shopId] = Shop({
            id: shopId,
            owner: msg.sender,
            name: name,
            upiId: upiId,
            lat: lat,
            lng: lng,
            registeredAt: uint64(block.timestamp),
            updatedAt: uint64(block.timestamp),
            active: true,
            objectedBy: 0
        });

        emit ShopRegistered(shopId, msg.sender, name, upiId, lat, lng);
    }

    /// @notice Change the UPI ID of your shop. Old and new values stay visible in the event log.
    function updateUpi(uint256 shopId, string calldata newUpiId) external onlyShopOwner(shopId) {
        _checkUpi(newUpiId);
        Shop storage shop = shops[shopId];
        if (keccak256(bytes(shop.upiId)) == keccak256(bytes(newUpiId))) revert SameUpiId();

        string memory oldUpiId = shop.upiId;
        shop.upiId = newUpiId;
        shop.updatedAt = uint64(block.timestamp);

        emit UpiUpdated(shopId, oldUpiId, newUpiId);
    }

    /// @notice Mark your shop as closed. It stays on chain but is no longer trusted.
    function deactivateShop(uint256 shopId) external onlyShopOwner(shopId) {
        shops[shopId].active = false;
        emit ShopDeactivated(shopId);
    }

    /// @notice Neighbour watch: the owner of an older shop objects to a newer
    ///         registration close by, within the review period.
    ///         Typical case: a scammer registers their own QR at the real shop's counter.
    function objectTo(uint256 myShopId, uint256 newShopId) external onlyShopOwner(myShopId) {
        if (newShopId == 0 || newShopId > shopCount) revert ShopNotFound(newShopId);
        if (newShopId == myShopId) revert SameShop();

        Shop storage mine = shops[myShopId];
        Shop storage other = shops[newShopId];
        if (mine.objectedBy != 0) revert ObjectedShopCannotObject();
        if (!other.active) revert ShopNotActive();
        if (other.objectedBy != 0) revert AlreadyObjected();
        // Only an older shop can object, so a newcomer cannot attack the shop that was there first.
        if (other.registeredAt <= mine.registeredAt) revert NotNewer();
        if (block.timestamp > other.registeredAt + REVIEW_PERIOD) revert ReviewPeriodOver();
        if (_abs(other.lat - mine.lat) > OBJECTION_BOX || _abs(other.lng - mine.lng) > OBJECTION_BOX) {
            revert TooFar();
        }

        other.objectedBy = myShopId;
        emit ShopObjected(newShopId, myShopId);
    }

    // ---------- Read functions (free, no wallet needed) ----------

    function getShop(uint256 shopId) external view returns (Shop memory) {
        if (shopId == 0 || shopId > shopCount) revert ShopNotFound(shopId);
        return shops[shopId];
    }

    /// @notice List shops page by page: ids from `startId` up to `count` shops.
    function getShops(uint256 startId, uint256 count) external view returns (Shop[] memory page) {
        if (startId == 0) startId = 1;
        if (count > MAX_PAGE_SIZE) count = MAX_PAGE_SIZE;
        if (startId > shopCount) return new Shop[](0);

        uint256 available = shopCount - startId + 1;
        if (count > available) count = available;

        page = new Shop[](count);
        for (uint256 i = 0; i < count; i++) {
            page[i] = shops[startId + i];
        }
    }

    // ---------- Input checks ----------

    /// @dev A UPI ID looks like "name@bank": one '@' with text on both sides,
    ///      no spaces, and lowercase only (the app lowercases before sending).
    function _checkUpi(string calldata upiId) private pure {
        bytes calldata b = bytes(upiId);
        if (b.length < 3 || b.length > MAX_UPI_LENGTH) revert InvalidUpiId();

        uint256 atCount = 0;
        uint256 atIndex = 0;
        for (uint256 i = 0; i < b.length; i++) {
            bytes1 c = b[i];
            if (c == "@") {
                atCount++;
                atIndex = i;
            } else if (
                !((c >= "a" && c <= "z") || (c >= "0" && c <= "9") || c == "." || c == "-" || c == "_")
            ) {
                revert InvalidUpiId();
            }
        }
        if (atCount != 1 || atIndex == 0 || atIndex == b.length - 1) revert InvalidUpiId();
    }

    /// @dev Inside the valid range, and not exactly (0, 0), which usually means
    ///      the phone failed to get a location.
    function _checkLocation(int32 lat, int32 lng) private pure {
        if (lat < -MAX_LAT || lat > MAX_LAT) revert InvalidLocation();
        if (lng < -MAX_LNG || lng > MAX_LNG) revert InvalidLocation();
        if (lat == 0 && lng == 0) revert InvalidLocation();
    }

    /// @dev Absolute value. Differences of valid coordinates always fit in int32.
    function _abs(int32 x) private pure returns (int32) {
        return x < 0 ? -x : x;
    }
}
