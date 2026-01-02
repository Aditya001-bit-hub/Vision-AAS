import axios from "axios";
import { SocksProxyAgent } from "socks-proxy-agent";

const agent = new SocksProxyAgent("socks5h://127.0.0.1:9050");

/**
 * Verify that Tor is working correctly
 * Tests connection to check.torproject.org
 */
export async function verifyTorConnection(): Promise<{ working: boolean; message: string }> {
  try {
    const response = await axios.get("http://check.torproject.org", {
      httpAgent: agent,
      httpsAgent: agent,
      timeout: 20000,
      validateStatus: () => true
    });

    const isWorking = response.data.includes("Congratulations") || 
                     response.data.includes("You are using Tor");

    return {
      working: isWorking,
      message: isWorking 
        ? "Tor is working correctly" 
        : "Tor connection failed - not using Tor network"
    };
  } catch (error: any) {
    return {
      working: false,
      message: `Tor verification error: ${error.message}`
    };
  }
}

/**
 * Check if Tor proxy is listening on port 9050
 */
export async function checkTorPort(): Promise<boolean> {
  try {
    // Try to make a simple request through Tor
    await axios.get("http://127.0.0.1:9050", {
      timeout: 2000,
      validateStatus: () => true
    });
    return true;
  } catch (error) {
    // Port might be listening but not responding to HTTP (which is expected for SOCKS)
    // Try actual Tor connection instead
    try {
      const response = await axios.get("http://check.torproject.org", {
        httpAgent: agent,
        httpsAgent: agent,
        timeout: 5000,
        validateStatus: () => true
      });
      return response.status === 200;
    } catch {
      return false;
    }
  }
}

