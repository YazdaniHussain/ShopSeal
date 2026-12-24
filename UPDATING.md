# Updating ShopSeal

How to change the app or the contract after it is live.

## 1. Changing the web app (most changes)

Pages, text, design and the green/red/yellow rules all live in `web/`.

1. **Change** the code in `web/src/...`.
2. **Test** locally:
   ```bash
   cd web
   npm test          # app tests must pass
   npm run dev       # check it in the browser at http://localhost:5173
   npm run build     # make sure the production build works
   ```
3. **Commit** from the repo root:
   ```bash
   git add .
   git status        # check: no .env, no node_modules
   git commit -m "Short description of the change"
   ```
4. **Push**:
   ```bash
   git push
   ```
5. **Redeploy:** Vercel is connected to the GitHub repo, so every push to `main` builds and publishes the new version automatically, usually within a minute. Check the deployment in the Vercel dashboard, then open https://shopseal.vercel.app.

Because the app is a PWA, a phone may keep the old version until the app is closed and reopened once.

If you push to a different branch, Vercel makes a **preview** link instead of changing the live site, which is useful for testing before merging.

## 2. Changing the smart contract

A deployed contract **cannot be edited**. That is the point of a blockchain register. Changing `contracts/contracts/ShopSeal.sol` means deploying a **new** contract:

1. Change the contract and its tests, then run `cd contracts && npm test`.
2. Deploy the new contract with a new deployment id, for example:
   ```bash
   npx hardhat ignition deploy ignition/modules/ShopSeal.js --network sepolia --build-profile production --deployment-id sepolia-v3
   ```
   This needs `contracts/.env` with a test-only wallet key (never commit it).
3. The new contract has a **new address**. Copy it and its deployment block number (from `contracts/ignition/deployments/<id>/`) into `web/src/lib/config.js`, or set `VITE_CONTRACT_ADDRESS` and `VITE_DEPLOY_BLOCK` in Vercel → Project → Settings → Environment Variables and redeploy.
4. If you add or change functions or events, update `web/src/lib/abi.js` to match.
5. Update the address in `README.md`, then commit and push as above.

**Old data does not move.** Shops registered on the old contract stay on the old address forever. The new contract starts empty, so shops must register again. The old contract cannot be deleted. It simply stops being used by the app.

## Version history

| Version | Address | Notes |
|---|---|---|
| v1 | `0x5b4fC932Cf5CE024A1a9d6746a401896501F61d7` | first version, no shops registered, not used |
| v2 | `0x21C6DC65Cc1401E7C8c3f24172cf2606e8225881` | adds neighbour watch (`objectTo`, `objectedBy`) |
