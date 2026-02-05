import dotenv from 'dotenv';

// Load environment variables from .env file
dotenv.config();

/**
 * Platform type - either OpenAI or Azure OpenAI
 */
type Platform = 'openai' | 'azure';

/**
 * Configuration interface for the application
 */
interface Config {
    platform: Platform;
    openai: {
        apiKey: string;
        projectId?: string;
        model: string;
    };
    azure: {
        endpoint: string;
        apiKey: string;
        deploymentName: string;
        embeddingDeployment: string;
    };
    qdrant: {
        url: string;
        apiKey?: string;
    };
}

/**
 * Load and validate configuration from environment variables
 */
function loadConfig(): Config {
    const platform = (process.env.PLATFORM || 'openai') as Platform;

    // Validate platform value
    if (platform !== 'openai' && platform !== 'azure') {
        throw new Error('PLATFORM must be either "openai" or "azure"');
    }

    // Load OpenAI configuration
    const openaiConfig = {
        apiKey: process.env.OPENAI_API_KEY || '',
        ...(process.env.OPENAI_PROJECT_ID && { projectId: process.env.OPENAI_PROJECT_ID }),
        model: process.env.OPENAI_MODEL || 'gpt-4',
    };

    // Load Azure configuration
    const azureConfig = {
        endpoint: process.env.AZURE_OPENAI_ENDPOINT || '',
        apiKey: process.env.AZURE_OPENAI_API_KEY || '',
        deploymentName: process.env.AZURE_DEPLOYMENT_NAME || '',
        embeddingDeployment: process.env.AZURE_EMBEDDING_DEPLOYMENT || 'text-embedding-ada-002',
    };

    // Load Qdrant configuration
    const qdrantConfig = {
        url: process.env.QDRANT_URL || 'http://localhost:6333',
        ...(process.env.QDRANT_API_KEY && { apiKey: process.env.QDRANT_API_KEY }),
    };

    // Validate required fields based on platform
    if (platform === 'openai' && !openaiConfig.apiKey) {
        throw new Error('OPENAI_API_KEY is required when PLATFORM=openai');
    }

    if (platform === 'azure') {
        if (!azureConfig.endpoint || !azureConfig.apiKey || !azureConfig.deploymentName) {
            throw new Error(
                'AZURE_OPENAI_ENDPOINT, AZURE_OPENAI_API_KEY, and AZURE_DEPLOYMENT_NAME are required when PLATFORM=azure'
            );
        }
    }

    return {
        platform,
        openai: openaiConfig,
        azure: azureConfig,
        qdrant: qdrantConfig,
    };
}

// Export the configuration
export const config = loadConfig();

// Export helper to check current platform
export const isOpenAI = () => config.platform === 'openai';
export const isAzure = () => config.platform === 'azure';
