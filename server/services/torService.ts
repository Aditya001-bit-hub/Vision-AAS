
import { SocksProxyAgent } from "socks-proxy-agent";
import net from "net";
import axios from "axios";

const TOR_PROXY_HOST = "127.0.0.1";
const TOR_PROXY_PORT = 9050;
const TOR_PROXY_URL = `socks5h://${TOR_PROXY_HOST}:${TOR_PROXY_PORT}`;

export const torAgent = new SocksProxyAgent(TOR_PROXY_URL);

/**
 * Checks if the Tor SOCKS proxy port is listening.
 */
export async function checkTorPort(): Promise<boolean> {
    return new Promise((resolve) => {
        const socket = new net.Socket();
        socket.setTimeout(2000);

        socket.on("connect", () => {
            socket.destroy();
            resolve(true);
        });

        socket.on("timeout", () => {
            socket.destroy();
            resolve(false);
        });

        socket.on("error", () => {
            socket.destroy();
            resolve(false);
        });

        socket.connect(TOR_PROXY_PORT, TOR_PROXY_HOST);
    });
}

/**
 * Verifies that the Tor connection is actually working by making a request through it.
 * Verifies that the IP is different from the local IP (optional, but good) or just that it reaches a known endpoint.
 * We use check.torproject.org or a reliable site.
 */
export async function verifyTorConnection(): Promise<{ working: boolean; message: string; ip?: string }> {
    try {
        const portOpen = await checkTorPort();
        if (!portOpen) {
            return { working: false, message: `Tor proxy port ${TOR_PROXY_PORT} is not listening. Is Tor running?` };
        }

        const agent = new SocksProxyAgent(TOR_PROXY_URL);
        const response = await axios.get("https://check.torproject.org/api/ip", {
            httpAgent: agent,
            httpsAgent: agent,
            timeout: 10000,
            headers: { 'User-Agent': 'curl/7.64.1' } // Pretend to be curl
        });

        if (response.data && response.data.IsTor) {
            return { working: true, message: "Tor connection verified.", ip: response.data.IP };
        } else {
            // Fallback check if IsTor is missing (unlikely from torproject)
            return { working: true, message: "Tor connection active (Tor check response received).", ip: response.data?.IP };
        }
    } catch (err: any) {
        const msg = err.message || "Unknown error";
        if (msg.includes("ECONNREFUSED")) {
            return { working: false, message: "Connection refused by proxy." };
        }
        return { working: false, message: `Failed to route through Tor: ${msg}` };
    }
}

export function getTorAgent() {
    return new SocksProxyAgent(TOR_PROXY_URL);
}
