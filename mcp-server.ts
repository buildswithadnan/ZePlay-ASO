import 'dotenv/config';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { analyzeAppScreenshots } from './lib/ai/screenshot-analysis';
import { generateCreativeDirections } from './lib/ai/creative-direction';
import { generateMarketingSuite } from './lib/ai/marketing-copy';
import { localizePlayKitContent } from './lib/ai/localization';
import { generateVectorDesignConcepts } from './lib/ai/image-generation';
import { SUPPORTED_LANGUAGES, type SupportedLocale } from './lib/types/playkit';

type ToolArguments = Record<string, unknown>;

const tools = [
  {
    name: 'analyze_screenshots',
    description: 'Analyze Android app screenshots for Google Play listing and ASO insights.',
    inputSchema: {
      type: 'object',
      properties: {
        appName: { type: 'string' },
        category: { type: 'string' },
        description: { type: 'string' },
        targetAudience: { type: 'string' },
        screenshots: {
          type: 'array',
          maxItems: 10,
          items: {
            type: 'object',
            properties: {
              screenshotId: { type: 'string' },
              fileName: { type: 'string' },
              mimeType: { type: 'string', enum: ['image/png', 'image/jpeg'] },
              base64: { type: 'string' },
            },
            required: ['base64'],
          },
        },
      },
      required: ['appName', 'screenshots'],
    },
  },
  {
    name: 'generate_creative_directions',
    description: 'Generate three visual directions for Google Play store creatives.',
    inputSchema: {
      type: 'object',
      properties: {
        appName: { type: 'string' },
        category: { type: 'string' },
        description: { type: 'string' },
        brandColors: {
          type: 'object',
          properties: {
            primary: { type: 'string' },
            secondary: { type: 'string' },
            accent: { type: 'string' },
          },
        },
      },
      required: ['appName'],
    },
  },
  {
    name: 'generate_marketing_suite',
    description: 'Generate Google Play listing, ASO keywords, hooks, and launch copy.',
    inputSchema: {
      type: 'object',
      properties: {
        appName: { type: 'string' },
        category: { type: 'string' },
        description: { type: 'string' },
        developerName: { type: 'string' },
        targetAudience: { type: 'string' },
        targetCountries: { type: 'string' },
      },
      required: ['appName'],
    },
  },
  {
    name: 'localize_listing',
    description: 'Translate a Google Play listing and related copy into a supported language.',
    inputSchema: {
      type: 'object',
      properties: {
        targetLocale: {
          type: 'string',
          enum: SUPPORTED_LANGUAGES.map((language) => language.code),
        },
        appName: { type: 'string' },
        listing: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            shortDescription: { type: 'string' },
            fullDescription: { type: 'string' },
          },
        },
        screenCopy: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              screenshotId: { type: 'string' },
              headline: { type: 'string' },
              subtitle: { type: 'string' },
            },
          },
        },
        marketingSnippet: { type: 'string' },
      },
      required: ['targetLocale', 'appName'],
    },
  },
  {
    name: 'generate_vector_artwork',
    description: 'Generate sanitized SVG artwork concepts for Play Store assets.',
    inputSchema: {
      type: 'object',
      properties: {
        kind: { type: 'string', enum: ['app_icon', 'feature_graphic', 'screenshot_bg'] },
        appName: { type: 'string' },
        category: { type: 'string' },
        description: { type: 'string' },
        brandColors: {
          type: 'object',
          properties: {
            primary: { type: 'string' },
            secondary: { type: 'string' },
            accent: { type: 'string' },
          },
        },
      },
      required: ['kind', 'appName'],
    },
  },
];

function objectValue(value: unknown): ToolArguments {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as ToolArguments)
    : {};
}

function stringValue(args: ToolArguments, key: string, fallback = ''): string {
  const value = args[key];
  if (value === undefined) return fallback;
  if (typeof value !== 'string') throw new Error(`${key} must be a string.`);
  return value;
}

function brandColors(args: ToolArguments) {
  const colors = objectValue(args.brandColors);
  return {
    primary: stringValue(colors, 'primary', '#2563EB'),
    secondary: stringValue(colors, 'secondary', '#0F172A'),
    accent: stringValue(colors, 'accent', '#0EA5E9'),
  };
}

async function callTool(name: string, args: ToolArguments): Promise<unknown> {
  const appName = stringValue(args, 'appName').trim();
  if (!appName) throw new Error('Application name is required.');

  switch (name) {
    case 'analyze_screenshots': {
      if (!Array.isArray(args.screenshots) || args.screenshots.length === 0) {
        throw new Error('Provide at least one screenshot.');
      }
      if (args.screenshots.length > 10) throw new Error('Analyze up to 10 screenshots per request.');
      const screenshots = args.screenshots.map((shot, index) => {
        const item = objectValue(shot);
        const base64 = stringValue(item, 'base64');
        if (!base64 || base64.length > 12_000_000) {
          throw new Error(`Invalid or oversized screenshot payload at index ${index}.`);
        }
        const mimeType = item.mimeType === 'image/png' ? 'image/png' : 'image/jpeg';
        return {
          screenshotId: stringValue(item, 'screenshotId', `shot-${index}`),
          fileName: stringValue(item, 'fileName', `screenshot-${index + 1}.jpg`),
          mimeType,
          base64,
        };
      });
      return analyzeAppScreenshots({
        appName,
        category: stringValue(args, 'category', 'Productivity'),
        description: stringValue(args, 'description'),
        targetAudience: stringValue(args, 'targetAudience'),
        screenshots,
      });
    }
    case 'generate_creative_directions':
      return generateCreativeDirections({
        appName,
        category: stringValue(args, 'category', 'Productivity'),
        description: stringValue(args, 'description'),
        brandColors: brandColors(args),
      });
    case 'generate_marketing_suite':
      return generateMarketingSuite({
        appName,
        category: stringValue(args, 'category', 'Productivity'),
        description: stringValue(args, 'description'),
        developerName: stringValue(args, 'developerName', 'Independent Developer'),
        targetAudience: stringValue(args, 'targetAudience', 'Android mobile users'),
        targetCountries: stringValue(args, 'targetCountries', 'Global'),
      });
    case 'localize_listing': {
      const targetLocale = stringValue(args, 'targetLocale');
      if (!SUPPORTED_LANGUAGES.some((language) => language.code === targetLocale)) {
        throw new Error('Unsupported target localization language.');
      }
      const listing = objectValue(args.listing);
      const screenCopy = Array.isArray(args.screenCopy)
        ? args.screenCopy.map((item) => {
            const screen = objectValue(item);
            return {
              screenshotId: stringValue(screen, 'screenshotId'),
              headline: stringValue(screen, 'headline'),
              subtitle: stringValue(screen, 'subtitle'),
            };
          })
        : [];
      return localizePlayKitContent({
        targetLocale: targetLocale as SupportedLocale,
        appName,
        listing: {
          title: stringValue(listing, 'title', appName),
          shortDescription: stringValue(listing, 'shortDescription'),
          fullDescription: stringValue(listing, 'fullDescription'),
        },
        screenCopy,
        marketingSnippet: stringValue(args, 'marketingSnippet'),
      });
    }
    case 'generate_vector_artwork': {
      const kind = stringValue(args, 'kind');
      if (kind !== 'app_icon' && kind !== 'feature_graphic' && kind !== 'screenshot_bg') {
        throw new Error('Invalid artwork concept kind.');
      }
      return generateVectorDesignConcepts({
        kind,
        appName,
        category: stringValue(args, 'category', 'Productivity'),
        description: stringValue(args, 'description'),
        brandColors: brandColors(args),
      });
    }
    default:
      throw new Error(`Unknown tool: ${name}`);
  }
}

export function createMcpServer() {
  const server = new Server(
    { name: 'zeplay-aso', version: '1.0.0' },
    { capabilities: { tools: {} } }
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools }));
  server.setRequestHandler(CallToolRequestSchema, async ({ params }) => {
    try {
      const result = await callTool(params.name, objectValue(params.arguments));
      return { content: [{ type: 'text', text: JSON.stringify(result) }] };
    } catch (error) {
      return {
        isError: true,
        content: [
          {
            type: 'text',
            text: error instanceof Error ? error.message : 'Tool execution failed.',
          },
        ],
      };
    }
  });
  return server;
}

async function startStdioServer() {
  const server = createMcpServer();
  await server.connect(new StdioServerTransport());
}

if (path.resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
  await startStdioServer();
}
