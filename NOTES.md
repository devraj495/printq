## Step 1: Express server
Problem: Git showed 578 changed files.
Cause: .gitignore was empty, so Git was tracking node_modules.
Fix: Added node_modules and .env to .gitignore.
Result: Git now shows only my own files.