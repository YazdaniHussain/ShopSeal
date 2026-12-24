import { expect } from "chai";
import { network } from "hardhat";

// Hardhat 3: each test file creates its own simulated blockchain.
const { ethers, networkHelpers } = await network.create();

// Fake shop data (testnet demo only, not a real UPI ID).
const NAME = "Sharma General Store";
const UPI = "sharmastore.demo@okdemo";
const LAT = 28_613_900; // 28.6139 degrees x 1,000,000
const LNG = 77_209_000; // 77.2090 degrees x 1,000,000

async function deploy() {
  const [owner, other] = await ethers.getSigners();
  const seal = await ethers.deployContract("ShopSeal");
  return { seal, owner, other };
}

async function deployWithShop() {
  const ctx = await deploy();
  await ctx.seal.registerShop(NAME, UPI, LAT, LNG);
  return ctx;
}

describe("ShopSeal", function () {
  describe("registerShop", function () {
    it("stores the shop with owner, details and time", async function () {
      const { seal, owner } = await deploy();

      await expect(seal.registerShop(NAME, UPI, LAT, LNG))
        .to.emit(seal, "ShopRegistered")
        .withArgs(1n, owner.address, NAME, UPI, LAT, LNG);

      const shop = await seal.getShop(1);
      const block = await ethers.provider.getBlock("latest");
      expect(shop.id).to.equal(1n);
      expect(shop.owner).to.equal(owner.address);
      expect(shop.name).to.equal(NAME);
      expect(shop.upiId).to.equal(UPI);
      expect(shop.lat).to.equal(BigInt(LAT));
      expect(shop.lng).to.equal(BigInt(LNG));
      expect(shop.registeredAt).to.equal(BigInt(block.timestamp));
      expect(shop.active).to.equal(true);
      expect(await seal.shopCount()).to.equal(1n);
    });

    it("gives each new shop the next id", async function () {
      const { seal, other } = await deployWithShop();
      await seal.connect(other).registerShop("Second Shop", "second@okdemo", -33_868_800, 151_209_300);
      const shop = await seal.getShop(2);
      expect(shop.owner).to.equal(other.address);
      expect(await seal.shopCount()).to.equal(2n);
    });

    it("accepts negative and edge coordinates", async function () {
      const { seal } = await deploy();
      await seal.registerShop(NAME, UPI, 90_000_000, -180_000_000);
      await seal.registerShop(NAME, UPI, -90_000_000, 180_000_000);
      expect(await seal.shopCount()).to.equal(2n);
    });
  });

  describe("bad input", function () {
    it("rejects an empty name", async function () {
      const { seal } = await deploy();
      await expect(seal.registerShop("", UPI, LAT, LNG)).to.be.revertedWithCustomError(seal, "EmptyName");
    });

    it("rejects a name over 64 bytes", async function () {
      const { seal } = await deploy();
      await expect(seal.registerShop("a".repeat(65), UPI, LAT, LNG)).to.be.revertedWithCustomError(
        seal,
        "NameTooLong",
      );
      // exactly 64 is fine
      await seal.registerShop("a".repeat(64), UPI, LAT, LNG);
    });

    const badUpis = {
      empty: "",
      "no @": "shopokdemo",
      "two @": "shop@ok@demo",
      "nothing before @": "@okdemo",
      "nothing after @": "shop@",
      "uppercase": "Shop@okdemo",
      "space": "shop name@okdemo",
      "too long": "a".repeat(95) + "@okdemo",
    };
    for (const [label, upi] of Object.entries(badUpis)) {
      it(`rejects a UPI ID with ${label}`, async function () {
        const { seal } = await deploy();
        await expect(seal.registerShop(NAME, upi, LAT, LNG)).to.be.revertedWithCustomError(seal, "InvalidUpiId");
      });
    }

    const badLocations = {
      "latitude above 90": [90_000_001, LNG],
      "latitude below -90": [-90_000_001, LNG],
      "longitude above 180": [LAT, 180_000_001],
      "longitude below -180": [LAT, -180_000_001],
      "exactly 0,0": [0, 0],
    };
    for (const [label, [lat, lng]] of Object.entries(badLocations)) {
      it(`rejects ${label}`, async function () {
        const { seal } = await deploy();
        await expect(seal.registerShop(NAME, UPI, lat, lng)).to.be.revertedWithCustomError(seal, "InvalidLocation");
      });
    }

    it("rejects an unknown shop id", async function () {
      const { seal } = await deployWithShop();
      await expect(seal.getShop(0)).to.be.revertedWithCustomError(seal, "ShopNotFound").withArgs(0n);
      await expect(seal.getShop(2)).to.be.revertedWithCustomError(seal, "ShopNotFound").withArgs(2n);
      await expect(seal.updateUpi(9, "new@okdemo")).to.be.revertedWithCustomError(seal, "ShopNotFound");
    });
  });

  describe("updateUpi", function () {
    it("lets the owner change the UPI ID and logs old and new values", async function () {
      const { seal } = await deployWithShop();
      await expect(seal.updateUpi(1, "newupi@okdemo"))
        .to.emit(seal, "UpiUpdated")
        .withArgs(1n, UPI, "newupi@okdemo");
      expect((await seal.getShop(1)).upiId).to.equal("newupi@okdemo");
    });

    it("blocks anyone who is not the owner", async function () {
      const { seal, other } = await deployWithShop();
      await expect(seal.connect(other).updateUpi(1, "scam@okdemo")).to.be.revertedWithCustomError(
        seal,
        "NotShopOwner",
      );
      expect((await seal.getShop(1)).upiId).to.equal(UPI);
    });

    it("rejects an invalid or unchanged UPI ID", async function () {
      const { seal } = await deployWithShop();
      await expect(seal.updateUpi(1, "bad")).to.be.revertedWithCustomError(seal, "InvalidUpiId");
      await expect(seal.updateUpi(1, UPI)).to.be.revertedWithCustomError(seal, "SameUpiId");
    });
  });

  describe("deactivateShop", function () {
    it("lets the owner deactivate, and then blocks further changes", async function () {
      const { seal } = await deployWithShop();
      await expect(seal.deactivateShop(1)).to.emit(seal, "ShopDeactivated").withArgs(1n);
      expect((await seal.getShop(1)).active).to.equal(false);
      await expect(seal.updateUpi(1, "new@okdemo")).to.be.revertedWithCustomError(seal, "ShopNotActive");
      await expect(seal.deactivateShop(1)).to.be.revertedWithCustomError(seal, "ShopNotActive");
    });

    it("blocks anyone who is not the owner", async function () {
      const { seal, other } = await deployWithShop();
      await expect(seal.connect(other).deactivateShop(1)).to.be.revertedWithCustomError(seal, "NotShopOwner");
      expect((await seal.getShop(1)).active).to.equal(true);
    });
  });

  describe("objectTo (neighbour watch)", function () {
    // Shop 1: the real shop. Shop 2: a scammer registers their own QR at the same counter.
    async function deployWithScammer() {
      const ctx = await deployWithShop();
      await ctx.seal.connect(ctx.other).registerShop(NAME, "scam@okdemo", LAT + 50, LNG + 50); // ~6 m away
      return ctx;
    }

    it("lets the older shop object to a newer one next to it", async function () {
      const { seal } = await deployWithScammer();
      await expect(seal.objectTo(1, 2)).to.emit(seal, "ShopObjected").withArgs(2n, 1n);
      expect((await seal.getShop(2)).objectedBy).to.equal(1n);
      expect((await seal.getShop(1)).objectedBy).to.equal(0n);
    });

    it("does not let the newer shop object to the older one", async function () {
      const { seal, other } = await deployWithScammer();
      await expect(seal.connect(other).objectTo(2, 1)).to.be.revertedWithCustomError(seal, "NotNewer");
    });

    it("only the owner of the older shop can object", async function () {
      const { seal, other } = await deployWithScammer();
      await expect(seal.connect(other).objectTo(1, 2)).to.be.revertedWithCustomError(seal, "NotShopOwner");
    });

    it("rejects objections to shops that are far away", async function () {
      const { seal, other } = await deployWithShop();
      await seal.connect(other).registerShop("Far Shop", "far@okdemo", LAT + 2_000, LNG); // ~220 m
      await expect(seal.objectTo(1, 2)).to.be.revertedWithCustomError(seal, "TooFar");
    });

    it("rejects objections after the review period", async function () {
      const { seal } = await deployWithScammer();
      await networkHelpers.time.increase(24 * 3600 + 1);
      await expect(seal.objectTo(1, 2)).to.be.revertedWithCustomError(seal, "ReviewPeriodOver");
    });

    it("rejects objecting twice, to itself, or to an unknown shop", async function () {
      const { seal } = await deployWithScammer();
      await seal.objectTo(1, 2);
      await expect(seal.objectTo(1, 2)).to.be.revertedWithCustomError(seal, "AlreadyObjected");
      await expect(seal.objectTo(1, 1)).to.be.revertedWithCustomError(seal, "SameShop");
      await expect(seal.objectTo(1, 9)).to.be.revertedWithCustomError(seal, "ShopNotFound");
    });

    it("an objected shop cannot object to others", async function () {
      const { seal, other } = await deployWithScammer();
      const [, , third] = await ethers.getSigners();
      await seal.connect(third).registerShop("Third", "third@okdemo", LAT + 80, LNG);
      await seal.objectTo(1, 2);
      await expect(seal.connect(other).objectTo(2, 3)).to.be.revertedWithCustomError(
        seal,
        "ObjectedShopCannotObject",
      );
    });
  });

  describe("getShops (listing)", function () {
    it("returns shops page by page", async function () {
      const { seal } = await deploy();
      for (let i = 1; i <= 5; i++) {
        await seal.registerShop(`Shop ${i}`, `shop${i}@okdemo`, LAT + i, LNG);
      }
      const first = await seal.getShops(1, 2);
      expect(first.map((s) => s.name)).to.deep.equal(["Shop 1", "Shop 2"]);

      const rest = await seal.getShops(3, 10); // asks for more than exist
      expect(rest.map((s) => Number(s.id))).to.deep.equal([3, 4, 5]);

      expect(await seal.getShops(6, 10)).to.have.length(0);
      expect((await seal.getShops(0, 1))[0].name).to.equal("Shop 1"); // 0 treated as 1
    });
  });
});
