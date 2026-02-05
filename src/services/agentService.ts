import OpenAI from 'openai';
import { config } from '../config/index.js';
import { memoryService } from './memoryService.js';

/**
 * Configuration for creating an AI agent
 */
interface AgentConfig {
    name: string;
    instructions: string;
    model?: string;
    temperature?: number;
}

/**
 * Agent Service - Manages AI agents with memory capabilities
 * 
 * This service:
 * - Creates OpenAI Assistants with memory function tools
 * - Manages conversation threads
 * - Handles function calling for memory operations
 * - Works with both OpenAI and Azure OpenAI
 */
class AgentService {
    private client: OpenAI;

    constructor() {
        // Initialize OpenAI client based on platform
        if (config.platform === 'openai') {
            // OpenAI configuration
            this.client = new OpenAI({
                apiKey: config.openai.apiKey,
                project: config.openai.projectId,
            });
        } else {
            // Azure OpenAI configuration
            this.client = new OpenAI({
                apiKey: config.azure.apiKey,
                baseURL: `${config.azure.endpoint}/openai/deployments/${config.azure.deploymentName}`,
                defaultQuery: { 'api-version': '2024-08-01-preview' },
                defaultHeaders: { 'api-key': config.azure.apiKey },
            });
        }
    }

    /**
     * Create an AI agent with memory capabilities
     * 
     * @param agentConfig - Configuration for the agent
     * @returns Created assistant object
     */
    async createAgent(agentConfig: AgentConfig) {
        const assistant = await this.client.beta.assistants.create({
            name: agentConfig.name,
            instructions: agentConfig.instructions,
            model: agentConfig.model || config.openai.model,
            temperature: agentConfig.temperature || 0.7,
            tools: [
                {
                    type: 'function',
                    function: {
                        name: 'search_memory',
                        description: 'Search the user\'s past memories and preferences to provide personalized responses',
                        parameters: {
                            type: 'object',
                            properties: {
                                query: {
                                    type: 'string',
                                    description: 'What to search for in the user\'s memories',
                                },
                            },
                            required: ['query'],
                        },
                    },
                },
                {
                    type: 'function',
                    function: {
                        name: 'save_memory',
                        description: 'Save important information about the user for future conversations',
                        parameters: {
                            type: 'object',
                            properties: {
                                information: {
                                    type: 'string',
                                    description: 'Important information to remember about the user',
                                },
                            },
                            required: ['information'],
                        },
                    },
                },
            ],
        });

        return assistant;
    }

    /**
     * Create a conversation thread
     * 
     * @returns Created thread object
     */
    async createThread() {
        const thread = await this.client.beta.threads.create();
        return thread;
    }

    /**
     * Send a message and get a response with memory integration
     * 
     * @param threadId - The conversation thread ID
     * @param assistantId - The assistant ID
     * @param message - User's message
     * @param userId - User identifier for memory operations
     * @returns Assistant's response
     */
    async sendMessage(
        threadId: string,
        assistantId: string,
        message: string,
        userId: string
    ): Promise<string> {
        // Step 1: Add user message to thread
        await this.client.beta.threads.messages.create(threadId, {
            role: 'user',
            content: message,
        });

        // Step 2: Run the assistant
        let run = await this.client.beta.threads.runs.create(threadId, {
            assistant_id: assistantId,
        });

        // Step 3: Wait for completion and handle function calls
        while (run.status === 'queued' || run.status === 'in_progress' || run.status === 'requires_action') {
            // Wait a bit before checking status
            await new Promise((resolve) => setTimeout(resolve, 1000));

            // Get updated run status
            run = await this.client.beta.threads.runs.retrieve(run.id, {
                thread_id: threadId,
            });

            // Handle function calls
            if (run.status === 'requires_action' && run.required_action?.type === 'submit_tool_outputs') {
                const toolCalls = run.required_action.submit_tool_outputs.tool_calls;

                // Execute all tool calls concurrently for better performance
                const toolOutputs = await Promise.all(toolCalls.map(async (toolCall) => {
                    const functionName = toolCall.function.name;
                    const functionArgs = JSON.parse(toolCall.function.arguments);

                    let output = '';

                    // Execute the appropriate function
                    if (functionName === 'search_memory') {
                        const memories = await memoryService.searchMemory(functionArgs.query, userId, 3);
                        output = JSON.stringify(memories.map(m => m.memory));
                    } else if (functionName === 'save_memory') {
                        /** 
                         * OPTIMIZATION: Background Memory Saving
                         * We do NOT 'await' the memory addition here. This allows the Assistant 
                         * run to proceed immediately while the heavy LLM-based fact extraction 
                         * happens in the background.
                         */
                        memoryService.addMemory(
                            [
                                { role: 'user', content: message },
                                { role: 'assistant', content: functionArgs.information },
                            ],
                            userId
                        ).catch(err => {
                            console.error('❌ Background memory save failed:', err);
                        });

                        output = 'Memory saved successfully (background task started)';
                    }

                    return {
                        tool_call_id: toolCall.id,
                        output,
                    };
                }));

                // Submit tool outputs
                run = await this.client.beta.threads.runs.submitToolOutputs(run.id, {
                    thread_id: threadId,
                    tool_outputs: toolOutputs,
                });
            }
        }

        // Step 4: Get the assistant's response
        const messages = await this.client.beta.threads.messages.list(threadId);
        const lastMessage = messages.data[0];

        if (lastMessage && lastMessage.role === 'assistant' && lastMessage.content[0]?.type === 'text') {
            return lastMessage.content[0].text.value;
        }

        return 'No response generated';
    }

    /**
     * Get all messages in a thread
     * 
     * @param threadId - The conversation thread ID
     * @returns Array of messages
     */
    async getMessages(threadId: string) {
        const messages = await this.client.beta.threads.messages.list(threadId);
        return messages.data;
    }

    /**
     * Delete an assistant
     * 
     * @param assistantId - The assistant ID to delete
     */
    async deleteAgent(assistantId: string) {
        await this.client.beta.assistants.delete(assistantId);
    }
}

// Export a singleton instance
export const agentService = new AgentService();
