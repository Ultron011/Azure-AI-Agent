import { agentService } from '../src/services/agentService.js';
import { memoryService } from '../src/services/memoryService.js';

/**
 * Chat Demo - Demonstrates AI Agent with Mem0 memory integration
 */
async function runDemo() {
    const userId = 'user_123';
    console.log('🚀 Starting AI Agent Memory Demo...\n');

    try {
        // 1. Create the Agent
        console.log('🤖 Creating Agent...');
        const agent = await agentService.createAgent({
            name: 'Memory-Aware Assistant',
            instructions: 'You are a helpful assistant that remembers user preferences. Use your memory tools to search for information before responding and save important facts you learn about the user.',
        });
        console.log(`✅ Agent created with ID: ${agent.id}\n`);

        // 2. First Conversation - Learning something
        console.log('--- SESSION 1: Learning ---');
        const thread1 = await agentService.createThread();
        const userMessage1 = "Hi! My name is Alice and I'm a software engineer from London. I prefer dark mode and I love drinking Earl Grey tea while coding.";

        console.log(`User: ${userMessage1}`);
        const response1 = await agentService.sendMessage(thread1.id, agent.id, userMessage1, userId);
        console.log(`Assistant: ${response1}\n`);

        // 3. Wait a moment for memory processing
        console.log('⏳ Waiting for memory to persist...');
        await new Promise(resolve => setTimeout(resolve, 2000));

        // 4. Second Conversation - Testing recall
        console.log('--- SESSION 2: Recalling ---');
        const thread2 = await agentService.createThread();
        const userMessage2 = "Hey! I'm back. Do you remember who I am and what I like?";

        console.log(`User: ${userMessage2}`);
        const response2 = await agentService.sendMessage(thread2.id, agent.id, userMessage2, userId);
        console.log(`Assistant: ${response2}\n`);

        // 5. Direct Memory Search
        console.log('--- Manual Memory Search ---');
        console.log('Searching for "user preferences"...');
        const memories = await memoryService.searchMemory('user preferences', userId);
        console.log('Found memories:');
        memories.forEach((m, i) => console.log(`${i + 1}. ${m.memory}`));

        // Cleanup
        console.log('\n🧹 Cleaning up...');
        await agentService.deleteAgent(agent.id);
        console.log('✅ Demo completed successfully!');

    } catch (error) {
        console.error('❌ Demo failed:', error);
    }
}

// Run the demo
runDemo();
