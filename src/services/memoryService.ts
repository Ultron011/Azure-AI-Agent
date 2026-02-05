import { Memory } from 'mem0ai/oss';
import { config } from '../config/index.js';

/**
 * Message format for memory operations
 */
interface Message {
    role: 'user' | 'assistant' | 'system';
    content: string;
}

/**
 * Memory search result from mem0
 */
interface MemoryResult {
    id: string;
    memory: string;
    score?: number;
    metadata?: Record<string, any>;
    userId?: string;
}

/**
 * Memory Service - Wraps mem0 for conversation memory management
 * 
 * This service handles all memory operations:
 * - Adding memories from conversations
 * - Searching for relevant memories
 * - Retrieving all user memories
 * - Deleting memories
 */
class MemoryService {
    private memory: Memory;

    constructor() {
        // Determine LLM provider and config based on platform
        const llmProvider = config.platform === 'openai' ? 'openai' : 'azure_openai';

        const llmConfig = config.platform === 'openai'
            ? {
                apiKey: config.openai.apiKey,
                model: config.openai.model,
            }
            : {
                azureEndpoint: config.azure.endpoint,
                apiKey: config.azure.apiKey,
                deploymentName: config.azure.deploymentName,
            };

        // Same for embedder (converts text to vectors)
        const embedderProvider = config.platform === 'openai' ? 'openai' : 'azure_openai';

        const embedderConfig = config.platform === 'openai'
            ? {
                apiKey: config.openai.apiKey,
                model: 'text-embedding-3-small',
            }
            : {
                azureEndpoint: config.azure.endpoint,
                apiKey: config.azure.apiKey,
                deploymentName: config.azure.embeddingDeployment,
            };

        // Initialize mem0 with Qdrant vector store
        this.memory = new Memory({
            version: 'v1.1',
            llm: {
                provider: llmProvider,
                config: llmConfig,
            },
            embedder: {
                provider: embedderProvider,
                config: embedderConfig,
            },
            vectorStore: {
                provider: 'qdrant',
                config: {
                    url: config.qdrant.url,
                    apiKey: config.qdrant.apiKey,
                    collectionName: 'memories',
                },
            },
        });
    }

    /**
     * Add memories from a conversation
     * 
     * @param messages - Array of conversation messages
     * @param userId - Unique user identifier
     * @param metadata - Optional metadata to attach to memories
     */
    async addMemory(
        messages: Message[],
        userId: string,
        metadata?: Record<string, any>
    ): Promise<void> {
        await this.memory.add(messages, {
            userId,
            ...(metadata && { metadata }),
        });
    }

    /**
     * Search for relevant memories
     * 
     * @param query - Search query
     * @param userId - User identifier to search within
     * @param limit - Maximum number of results (default: 5)
     * @returns Array of relevant memories with scores
     */
    async searchMemory(
        query: string,
        userId: string,
        limit: number = 5
    ): Promise<MemoryResult[]> {
        const results = await this.memory.search(query, {
            userId,
            limit,
        });

        return results.results || [];
    }

    /**
     * Get all memories for a user
     * 
     * @param userId - User identifier
     * @returns Array of all user memories
     */
    async getAllMemories(userId: string): Promise<MemoryResult[]> {
        const results = await this.memory.getAll({ userId });
        return results.results || [];
    }

    /**
     * Delete a specific memory
     * 
     * @param memoryId - ID of the memory to delete
     */
    async deleteMemory(memoryId: string): Promise<void> {
        await this.memory.delete(memoryId);
    }

    /**
     * Delete all memories for a user
     * 
     * @param userId - User identifier
     */
    async deleteAllMemories(userId: string): Promise<void> {
        await this.memory.deleteAll({ userId });
    }
}

// Export a singleton instance
export const memoryService = new MemoryService();
