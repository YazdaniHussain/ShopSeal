# ShopSeal: demo video script (about 4 minutes)

**Setup before recording**
- Laptop: open https://shopseal.vercel.app/#/demo. Print the two stickers, or show them on a second screen or tablet: **"Shop's real sticker"** (`sharmastore.demo@okdemo`) and **"Scammer's sticker"** (`quickcash.demo@okdemo`).
- Tape the shop sticker to a box or wall: that's the "counter".
- Phone: the ShopSeal link open in Chrome, location ON. A second browser or wallet for the "scammer" part is optional.
- Laptop with the MetaMask extension on Sepolia, holding test ETH.
- Record the phone screen (Android screen recorder) and the laptop (Xbox Game Bar: Win + G), or film with a second phone.

---

### 0:00–0:30 · The problem (face or slides)

> "Small shops in India take UPI through a printed QR sticker. A common scam: someone sticks their own QR on top. Customers pay, the money goes to the scammer, and nobody notices until the shopkeeper says 'payment didn't come'.
> ShopSeal lets the customer check the sticker before paying, using a public blockchain register that nobody can quietly edit, not even us."

On screen: the home page, pointing at the live block number ("the app is reading the blockchain live").

### 0:30–1:30 · The shop registers its EXISTING sticker (laptop)

1. Open **Register**. "The shop keeps its PhonePe or Paytm sticker. Nothing is reprinted."
2. **Step 1:** Connect MetaMask. "This wallet becomes the owner of the shop's record."
3. **Step 2:** Scan the shop sticker with the webcam, or upload its image. "ShopSeal reads the UPI ID and payee name from the QR."
4. **Step 3:** Name is filled in, tap **Use my location**, point at the accuracy bar.
5. **Step 4:** Review, **Save to blockchain**, confirm in MetaMask. "This is a real transaction on the Sepolia test network."
6. Show the success screen and the **block number**, then click through to **Etherscan** for 3 seconds.
7. Switch to **Home**: the new shop appears in **Live on the register** by itself.

### 1:30–2:10 · Customer scans the real sticker = GREEN (phone)

1. On the phone, tap the round **Scan** button. The full-screen camera opens.
2. Scan the shop sticker. Show the steps ticking: QR read, location, register.
3. **Green, Verified**: shop name and "registered since". "No wallet, no fee. The phone read the blockchain for free."
4. Point at **Pay with UPI app**: "This opens the original QR in the customer's UPI app, unchanged." (Don't complete any payment.)

### 2:10–2:50 · Paste the fake QR = RED (phone)

1. Stick the **scammer sticker** over the shop sticker. "This is exactly what scammers do. Notice it even copies the shop's name."
2. Scan again. **Red, Don't pay**: "this QR pays someone else; the shop registered here is Sharma General Store."
3. Point at **Call 1930 / cybercrime.gov.in**: "if someone already paid, report quickly."
4. "There's no Pay button on red."

### 2:50–3:35 · What if the scammer registers their QR too? (neighbour watch)

Optional, needs a second wallet; otherwise explain with the Shops page.

1. With a second MetaMask account, register the scammer sticker at the same spot. The note warns it will be under review.
2. Customer scans it: **Yellow, New QR at this shop**. "It's never green. The blockchain proves Sharma Store was here first."
3. The real shopkeeper's home screen shows the alert **"New QR registered next to your shop"**. Tap it, then **Object**, then confirm in MetaMask.
4. Scan again: **Red, Reported by the shop here**. Open **Shops**, then the shop's timeline, to show the objection recorded on chain.
5. Mention: "If the shop gets a new bank account, the owner just updates the UPI ID from their own wallet, and it's green immediately."

### 3:35–4:00 · Wrap-up

> "ShopSeal is one installable web app for Android, iPhone and computers. The smart contract is the backend, with no server and no database. The register is public, so UPI apps could read it in their own scanners too.
> Limits we're honest about: the first registration at a spot is trusted, phone GPS can be wrong, and it only helps people who scan with ShopSeal. This is a testnet demo with made-up UPI IDs. Thank you."

On screen: GitHub repo link and https://shopseal.vercel.app.

---

**Say clearly in the video:** testnet demo, fake UPI IDs, no real payment made.
