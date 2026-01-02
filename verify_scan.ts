
import axios from 'axios';

async function test() {
    try {
        const url = "https://duckduckgogg42xjoc72x3sjasowoarfbgcmvfimaftt6twagswzczad.onion";
        console.log(`Scanning ${url} ...`);

        const res = await axios.post('http://localhost:3000/scan', { url });
        console.log("Status:", res.status);
        console.log("Data:", JSON.stringify(res.data, null, 2));

    } catch (e: any) {
        console.error("Error:", e.message);
        if (e.response) console.error("Response:", e.response.data);
    }
}
test();
