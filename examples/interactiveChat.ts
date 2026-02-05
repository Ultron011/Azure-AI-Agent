import * as readlinePromises from 'node:readline/promises';
import * as readline from 'node:readline';
import { stdin as input, stdout as output } from 'node:process';
import { agentService } from '../src/services/agentService.js';
import { memoryService } from '../src/services/memoryService.js';

/**
 * Interactive Demo - Real-time chat with AI Agent and Mem0 integration
 * Demonstrates STREAK isolation between User IDs and their private memory.
 */
async function runInteractiveDemo() {
    const rl = readlinePromises.createInterface({ input, output });

    // Track threads per user to demonstrate isolation
    const userThreads = new Map<string, string>();

    console.log('--- 🤖 AI Agent with Mem0 Interactive Demo ---');
    console.log('Available Commands:');
    console.log('  /whoami   - Show current User ID');
    console.log('  /switch   - Switch to a different User ID (Starts fresh thread)');
    console.log('  /memories - Show current stored memories for this user');
    console.log('  /clear    - Delete all stored memories for THIS user');
    console.log('  /exit     - Close the demo\n');

    try {
        // 1. Create the Agent
        process.stdout.write('🤖 Initializing Agent...');
        const agent = await agentService.createAgent({
            name: 'Professional Assistant',
            instructions: 'You are a professional assistant with long-term memory. Use the `search_memory` tool before every response to check for user preferences and history. Use `save_memory` to remember important details the user shares about themselves.',
        });
        console.log(' ✅ Ready!\n');

        // Initial Identity
        let userId = await rl.question('Enter your User ID to start: ');
        if (!userId.trim()) userId = 'anonymous';

        // Helper to get or create thread for current user
        const getThread = async (uid: string) => {
            if (!userThreads.has(uid)) {
                const thread = await agentService.createThread();
                userThreads.set(uid, thread.id);
                return thread.id;
            }
            return userThreads.get(uid)!;
        };

        let currentThreadId = await getThread(userId);
        console.log(`\nWelcome, ${userId}! Starting session...\n`);

        while (true) {
            const userMsg = await rl.question(`[${userId}] > `);

            if (userMsg.toLowerCase() === '/exit') break;

            if (userMsg.toLowerCase() === '/whoami') {
                console.log(`\n👤 User: ${userId} | 🧵 Thread: ${currentThreadId}\n`);
                continue;
            }

            if (userMsg.toLowerCase() === '/switch') {
                const newId = await rl.question('Enter new User ID: ');
                if (newId.trim() && newId !== userId) {
                    userId = newId;
                    currentThreadId = await getThread(userId);
                    console.log(`\n✅ Switched to: ${userId} (Using thread: ${currentThreadId})\n`);
                }
                continue;
            }

            if (userMsg.toLowerCase() === '/memories') {
                console.log(`\n🧠 Qdrant Memories for "${userId}":`);
                const memories = await memoryService.getAllMemories(userId);
                if (memories.length === 0) {
                    console.log(' (No memories found in vector database)');
                } else {
                    memories.forEach((m, i) => console.log(`  ${i + 1}. ${m.memory}`));
                }
                console.log('');
                continue;
            }

            if (userMsg.toLowerCase() === '/clear') {
                process.stdout.write(`\n🧹 Wiping memories for "${userId}"...`);
                await memoryService.deleteAllMemories(userId);
                console.log(' Done!\n');
                continue;
            }

            // Process normal message
            process.stdout.write('🤖 Thinking...');
            try {
                const response = await agentService.sendMessage(currentThreadId, agent.id, userMsg, userId);

                readline.moveCursor(output, -12, 0);
                readline.clearLine(output, 1);
                process.stdout.write('\r');

                console.log(`Assistant: ${response}\n`);
            } catch (err) {
                process.stdout.write('\n');
                console.error('❌ Error:', err instanceof Error ? err.message : err);
                console.log('');
            }
        }

        // Cleanup
        await agentService.deleteAgent(agent.id);
        console.log('\nCleaning up and exiting. Goodbye! 👋');
        rl.close();

    } catch (error) {
        console.error('❌ Critical Error:', error);
        rl.close();
    }
}

runInteractiveDemo();
