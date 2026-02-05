import { memoryService } from '../src/services/memoryService.js';
import { config } from '../src/config/index.js';

/**
 * Global Memory Inspection Utility
 * 
 * This script discovers ALL users currently stored in the Qdrant database
 * and displays their memories.
 */
async function inspectAllMemories() {
    console.log('🔍 Global Memory Inspector');
    console.log('--------------------------');
    console.log(`Vector Store: ${config.qdrant.url}`);

    try {
        const collectionName = 'memories';
        const qdrantUrl = `${config.qdrant.url}/collections/${collectionName}/points/scroll`;

        // 1. Fetch points from Qdrant
        const response = await fetch(qdrantUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                limit: 100,
                with_payload: true,
                with_vector: false
            })
        });

        if (!response.ok) {
            if (response.status === 404) {
                console.log(`\n❌ Error: Collection "${collectionName}" not found in Qdrant.`);
                console.log('Have you run a chat or demo yet to initialize the database?');
            } else {
                throw new Error(`Failed to query Qdrant: ${response.statusText} (${response.status})`);
            }
            return;
        }

        const data = (await response.json()) as any;
        const points = data.result?.points || [];

        if (points.length === 0) {
            console.log('\n📭 The "memories" collection is empty. No data has been saved yet.');
            return;
        }

        // 2. Discover unique user IDs
        // We check for several common payload keys used by mem0
        const userIds = new Set<string>();

        points.forEach((p: any) => {
            const payload = p.payload || {};
            // Mem0 typically uses 'user_id' in OSS version
            if (payload.user_id) userIds.add(payload.user_id);
            else if (payload.userId) userIds.add(payload.userId);
            else if (payload.id) userIds.add(payload.id);
        });

        if (userIds.size === 0) {
            console.log(`\n⚠️ Found ${points.length} points in Qdrant, but couldn't identify User IDs in the payload.`);
            console.log('First point payload preview:', JSON.stringify(points[0].payload, null, 2));
            return;
        }

        console.log(`\n📊 Found ${userIds.size} unique user(s) across ${points.length} memory points:`);

        // 3. Display memories for each discovered user
        for (const userId of Array.from(userIds).sort()) {
            const memories = await memoryService.getAllMemories(userId);
            console.log(`\n👤 User: [${userId}] (${memories.length} memories)`);

            if (memories.length === 0) {
                console.log('  (Memories found in Qdrant but SDK returned empty - check metadata filters)');
            } else {
                memories.forEach((m, i) => {
                    console.log(`  ${i + 1}. ${m.memory}`);
                });
            }
        }

    } catch (error) {
        console.error('❌ Error inspecting memories:', error);
        console.log('\nTroubleshooting:');
        console.log('1. Ensure Docker container is running (`docker ps`)');
        console.log('2. Check if you can open the dashboard: http://localhost:6333/dashboard');
    }
}

inspectAllMemories();
