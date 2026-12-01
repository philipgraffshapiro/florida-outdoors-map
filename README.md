# florida-outdoors-map
The site address opens the Friends guide with a shared password. Existing complete links still open the same map directly.

To change the shared password, run the following from the website checkout in PowerShell 7. Enter the new password at the masked prompt, then publish the updated `password.json`. Run this again if the guide's saved link key changes.

```powershell
Read-Host -MaskInput | node tools/set-password.mjs "path/to/private/guide-url.txt"
```

Only the encrypted guide key belongs in `password.json`. Keep the password and the complete link outside the repository.
