# Tor Setup & Integration Guide

## STEP 1: INSTALL & RUN TOR (MANDATORY)

### 🖥 Linux (Kali / Ubuntu)
```bash
sudo apt update
sudo apt install tor -y
sudo systemctl start tor
sudo systemctl enable tor
```

### 🪟 Windows
1. Download [Tor Expert Bundle](https://www.torproject.org/download/tor/)
2. Extract the archive
3. Run `tor.exe`
4. Wait for: `Bootstrapped 100% (done)`

### 🍎 macOS
```bash
brew install tor
brew services start tor
```

### ✅ Check Tor is Running
```bash
# Linux/Mac
netstat -tulnp | grep 9050
# or
lsof -i :9050

# Expected output:
# 127.0.0.1:9050
```

## STEP 2: VERIFY TOR IS WORKING

The application automatically verifies Tor on startup and before scans.

**Manual Verification:**
```bash
curl http://localhost:3000/tor/verify
```

**Expected Response:**
```json
{
  "portListening": true,
  "torWorking": true,
  "message": "Tor is working correctly",
  "status": "ready"
}
```

## STEP 3: APPLICATION FEATURES

### ✅ Auto Seed Generation
- Automatically generates seed URLs based on search query
- Keyword expansion for better coverage
- Supports dark web (.onion) and surface web seeds

### ✅ Real-Time Stats
- Dashboard updates every 8 seconds
- Endpoint: `GET /stats`
- Returns: total_vendors, high_risk, recent_crawls, drug_types

### ✅ Risk Scoring Pipeline
- NLP-based entity extraction
- Intent detection
- Risk score calculation (0-100)
- Automatic threat detection

### ✅ Safety Mode (STEP 8)
- **No login forms** - Detected and logged, not interacted with
- **No purchase buttons** - Detected and logged, not clicked
- **No JavaScript execution** - JS detected but not executed
- **Read-only access** - Only crawls, never interacts

## STEP 4: API ENDPOINTS

### Start Crawl
```bash
POST /start_crawl
{
  "query": "fentanyl",
  "scope": "dark",
  "depth": 2
}
```

### Real-Time Scan Logs (SSE)
```bash
GET /scan/logs/:searchTerm
```

### Get Stats
```bash
GET /stats
```

### Verify Tor
```bash
GET /tor/verify
```

## STEP 9: RUN ORDER

### Terminal 1: Start Tor
```bash
# Linux
sudo systemctl start tor

# Windows
tor.exe

# macOS
brew services start tor
```

### Terminal 2: Start Backend
```bash
cd /Users/adityasharma/Downloads/Vision
npm run dev
```

### Browser: Open Frontend
```
http://localhost:3000
```

## TROUBLESHOOTING

### Tor Not Working
1. Check if Tor is running: `netstat -an | grep 9050`
2. Verify Tor: `curl http://localhost:3000/tor/verify`
3. Restart Tor:
   - Linux: `sudo systemctl restart tor`
   - Windows: Restart `tor.exe`
   - macOS: `brew services restart tor`

### Connection Timeout
- Tor might be slow to bootstrap
- Wait for "Bootstepped 100% (done)" message
- Increase timeout in `torCrawler.ts` if needed

### No Results
- Check Tor is actually routing traffic
- Verify onion URLs are valid
- Check console logs for errors

## SECURITY NOTES

⚠️ **IMPORTANT**: This tool is for OSINT (Open Source Intelligence) purposes only.
- Never attempts to login
- Never makes purchases
- Never executes JavaScript
- Read-only crawling only

