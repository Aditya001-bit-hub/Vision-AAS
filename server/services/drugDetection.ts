
export interface DrugMatch {
    drugName: string;
    matchedKeyword: string;
    context: string;
}

export class DrugDetectionService {
    // STRICT ALLOWED LIST - DO NOT EDIT WITHOUT AUTHORIZATION
    private static readonly ALLOWED_DRUGS = [
        { name: "Alcohol", slang: ["booze", "sauce"] },
        { name: "Xanax", slang: ["xannies", "bars"] },
        { name: "Oxycodone", slang: ["oxy", "oc"] },
        { name: "Morphine", slang: ["m"] },
        { name: "Hydrocodone", slang: ["vicodin", "vikes"] },
        { name: "Fentanyl", slang: ["fent"] },
        { name: "Codeine Syrup", slang: ["lean", "sizzurp"] },
        { name: "Heroin", slang: ["smack", "h", "junk"] },
        { name: "Methadone", slang: [] },
        { name: "Marijuana", slang: ["weed", "pot", "mary jane"] },
        { name: "Hashish", slang: ["hash"] },
        { name: "THC Vape", slang: ["vape", "pen"] },
        { name: "Kief", slang: [] },
        { name: "LSD", slang: ["acid", "tabs"] },
        { name: "Psilocybin Mushrooms", slang: ["shrooms"] },
        { name: "DMT", slang: ["dimitri"] },
        { name: "Mescaline", slang: ["peyote"] },
        { name: "Ayahuasca", slang: [] },
        { name: "MDMA", slang: ["ecstasy", "molly", "xtc"] },
        { name: "MDA", slang: ["sally"] },
        { name: "2C-B", slang: ["nexus"] },
        { name: "Ketamine", slang: ["k", "special k"] },
        { name: "GHB", slang: ["gina", "liquid ecstasy"] },
        { name: "Benzodiazepines / Benzos", slang: ["k-pins", "pins"] },
        { name: "DXM", slang: ["robo", "dex"] },
        { name: "Methamphetamine", slang: ["meth", "crystal", "ice"] },
        { name: "Cocaine", slang: ["coke", "blow", "snow"] },
        { name: "Crack Cocaine", slang: ["crack", "rock"] },
        { name: "Adderall", slang: ["addys"] },
        { name: "Ritalin", slang: ["rids"] },
        { name: "Bath Salts", slang: ["flakka", "cloud 9"] },
        { name: "Synthetic Cannabinoids", slang: ["spice", "k2"] },
        { name: "NBOMe", slang: ["n-bomb"] },
        { name: "Fentanyl Analogs", slang: [] },
        { name: "Salvia", slang: ["sally d"] },
        { name: "Nitrous Oxide", slang: ["whippets"] },
        { name: "Inhalants", slang: ["huffing"] },
        { name: "Mephedrone", slang: ["drone"] },
        { name: "PMA / PMMA", slang: [] },
        { name: "Kratom", slang: [] },
        { name: "Ibogaine", slang: [] },
        { name: "Tobacco / Nicotine", slang: ["cigs", "vape"] },
        { name: "Caffeine Pills", slang: ["no-doz"] },
        { name: "Anabolic Steroids", slang: ["juice"] },
        { name: "Magic Truffles", slang: [] },
        { name: "Poppers", slang: [] },
        { name: "Noopept", slang: [] },
        { name: "Racetams", slang: [] },
        { name: "Kava", slang: [] },
        { name: "Codeine Tablets", slang: [] },
    ];

    /**
     * Scans content for drug terms and returns formatted results and raw matches.
     */
    public detectDrugs(content: string, url: string = "N/A"): { report: string, matches: DrugMatch[] } {
        const matches: DrugMatch[] = [];
        const lowerContent = content.toLowerCase();

        for (const drug of DrugDetectionService.ALLOWED_DRUGS) {
            // Check the main drug name
            this.checkTerm(drug.name, drug.name, content, lowerContent, matches);

            // Check slang terms
            for (const slang of drug.slang) {
                this.checkTerm(drug.name, slang, content, lowerContent, matches);
            }
        }

        if (matches.length === 0) {
            return { report: "No result found", matches: [] };
        }

        // Format output
        const report = matches
            .map(
                (m) =>
                    `${m.drugName} | ${m.matchedKeyword} | ${m.context} | ${url}`
            )
            .join("\n");

        return { report, matches };
    }

    private checkTerm(
        drugName: string,
        term: string,
        originalContent: string,
        lowerContent: string,
        matches: DrugMatch[]
    ) {
        // Determine if the term requires strict boundary checking.
        // For single letters/short words like "H", "K", "M", strict boundaries are crucial.
        // For multi-word terms like "mary jane", we need to handle spaces.

        // Escaping regex special characters in term just in case (though our list is mostly clean)
        const escapedTerm = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').toLowerCase();

        // Create regex with word boundaries to avoid partial matches (e.g. "pot" matching "potato")
        // \b matches at word boundaries.
        const regex = new RegExp(`\\b${escapedTerm}\\b`, "gi");

        let match;
        while ((match = regex.exec(originalContent)) !== null) {
            // Get context (approx 50 chars before and after)
            const start = Math.max(0, match.index - 50);
            const end = Math.min(originalContent.length, match.index + term.length + 50);
            let context = originalContent.substring(start, end).replace(/\n/g, " ").trim();

            // Add ... if truncated
            if (start > 0) context = "..." + context;
            if (end < originalContent.length) context = context + "...";

            matches.push({
                drugName: drugName,
                matchedKeyword: term, // Return the term from our list, not the matched text (which might differ in case)
                context: context,
            });
        }
    }
}

export const drugDetector = new DrugDetectionService();
