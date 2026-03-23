# My Certificate Vault

This is a secure, offline-first digital vault for job site certificates and orientations, built with Next.js 15 and Firebase.

## Deployment & Iteration

This project is configured for **Firebase App Hosting**. 

### How to Update
1. **Push to GitHub**: Simply push your changes to your connected GitHub repository.
2. **Automatic Build**: Firebase will automatically detect the push, build your Next.js application, and deploy the new version.
3. **Rollbacks**: If a new update has issues, you can use the "Rollback" feature in the Firebase Console to revert to a previous stable build instantly.

### Local Development
To run the project locally:
```bash
npm install
npm run dev
```

### AI Integration
The app uses **Genkit** with **Gemini 1.5 Flash** for data extraction and perspective correction. To test Genkit flows locally:
```bash
npm run genkit:dev
```

## Privacy & Costs
- **Zero Database Costs**: Uses IndexedDB for local storage.
- **Offline First**: All certificates are stored on your device and are accessible without an internet connection.
- **Low-Cost AI**: Gemini 1.5 Flash is optimized for high-speed, low-cost document processing.
