import type { OAuthCredentials, OAuthLoginCallbacks } from "@mariozechner/pi-ai";
import type { ExtensionAPI } from "@mariozechner/pi-coding-agent";

const PROVIDER_ID = "baseten";
const PROVIDER_NAME = "Baseten";
const BASE_URL = "https://inference.baseten.co/v1";
const MODELS_DEV_URL = "https://models.dev/api.json";
const MODELS_DEV_PROVIDER_KEY = "baseten";

type ProviderModel = {
  id: string;
  name: string;
  reasoning: boolean;
  input: Array<"text" | "image">;
  cost: {
    input: number;
    output: number;
    cacheRead: number;
    cacheWrite: number;
  };
  contextWindow: number;
  maxTokens: number;
};

const DEFAULT_MODELS: ProviderModel[] = [
  {
    id: "moonshotai/Kimi-K2.6",
    name: "Kimi K2.6",
    reasoning: true,
    input: ["text"],
    cost: { input: 0.6, output: 3, cacheRead: 0, cacheWrite: 0 },
    contextWindow: 262144,
    maxTokens: 8192,
  },
  {
    id: "moonshotai/Kimi-K2.5",
    name: "Kimi K2.5",
    reasoning: true,
    input: ["text"],
    cost: { input: 0.6, output: 3, cacheRead: 0, cacheWrite: 0 },
    contextWindow: 262144,
    maxTokens: 8192,
  },
  {
    id: "zai-org/GLM-5",
    name: "GLM-5",
    reasoning: true,
    input: ["text"],
    cost: { input: 0.95, output: 3.15, cacheRead: 0, cacheWrite: 0 },
    contextWindow: 202752,
    maxTokens: 131072,
  },
  {
    id: "deepseek-ai/DeepSeek-V3.1",
    name: "DeepSeek V3.1",
    reasoning: true,
    input: ["text"],
    cost: { input: 0.5, output: 1.5, cacheRead: 0, cacheWrite: 0 },
    contextWindow: 164000,
    maxTokens: 131000,
  },
  {
    id: "nvidia/Nemotron-120B-A12B",
    name: "Nemotron 3 Super",
    reasoning: true,
    input: ["text"],
    cost: { input: 0.3, output: 0.75, cacheRead: 0, cacheWrite: 0 },
    contextWindow: 262144,
    maxTokens: 32678,
  },
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function toFiniteNumber(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function normalizeInput(value: unknown): Array<"text" | "image"> {
  if (!isRecord(value) || !Array.isArray(value.input)) return ["text"];
  const inputs = value.input.filter((item): item is string => typeof item === "string");
  return inputs.includes("image") || inputs.includes("video") ? ["text", "image"] : ["text"];
}

function normalizeProviderModel(id: string, value: unknown): ProviderModel | undefined {
  if (!isRecord(value)) return undefined;

  const cost = isRecord(value.cost) ? value.cost : {};
  const limit = isRecord(value.limit) ? value.limit : {};
  const rawName = typeof value.name === "string" && value.name.trim() ? value.name.trim() : id;

  return {
    id,
    name: rawName,
    reasoning: Boolean(value.reasoning),
    input: normalizeInput(value.modalities),
    cost: {
      input: toFiniteNumber(cost.input),
      output: toFiniteNumber(cost.output),
      cacheRead: toFiniteNumber(cost.cache_read ?? cost.cacheRead),
      cacheWrite: toFiniteNumber(cost.cache_write ?? cost.cacheWrite),
    },
    contextWindow: Math.max(1, Math.floor(toFiniteNumber(limit.context, 262144))),
    maxTokens: Math.max(1, Math.floor(toFiniteNumber(limit.output, 32768))),
  };
}

async function fetchModelsFromModelsDev(): Promise<ProviderModel[] | undefined> {
  try {
    const res = await fetch(MODELS_DEV_URL);
    if (!res.ok) return undefined;
    const data = (await res.json()) as Record<string, unknown>;
    const provider = data[MODELS_DEV_PROVIDER_KEY];
    if (!isRecord(provider) || !isRecord(provider.models)) return undefined;

    const models = Object.entries(provider.models as Record<string, unknown>)
      .map(([id, val]) => normalizeProviderModel(id, val))
      .filter((m): m is ProviderModel => Boolean(m))
      .sort((a, b) => a.id.localeCompare(b.id));

    return models.length > 0 ? models : undefined;
  } catch {
    return undefined;
  }
}

async function loginWithApiKey(callbacks: OAuthLoginCallbacks): Promise<OAuthCredentials> {
  const key = (
    await callbacks.onPrompt({ message: `Paste ${PROVIDER_NAME} API key:` })
  ).trim();

  if (!key) throw new Error("No API key provided.");

  return {
    access: key,
    refresh: key,
    expires: Date.now() + 3650 * 24 * 60 * 60 * 1000,
  };
}

async function refreshApiKey(credentials: OAuthCredentials): Promise<OAuthCredentials> {
  return credentials;
}

export default function basetenExtension(pi: ExtensionAPI) {
  const providerConfig = (models: ProviderModel[]) => ({
    baseUrl: BASE_URL,
    api: "openai-completions" as const,
    models,
    oauth: {
      name: PROVIDER_NAME,
      login: loginWithApiKey,
      refreshToken: refreshApiKey,
      getApiKey: (credentials: OAuthCredentials) => credentials.access,
    },
  });

  const initialModels = [...DEFAULT_MODELS];

  pi.registerProvider(PROVIDER_ID, providerConfig(initialModels));

  fetchModelsFromModelsDev().then((remoteModels) => {
    if (!remoteModels) return;
    // Merge: local defaults take precedence, remote fills in any missing
    const localIds = new Set(initialModels.map((m) => m.id));
    const merged = [...initialModels, ...remoteModels.filter((m) => !localIds.has(m.id))];
    pi.registerProvider(PROVIDER_ID, providerConfig(merged));
  });
}