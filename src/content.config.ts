import { defineCollection, z } from 'astro:content';
import { glob as globLoader, file as fileLoader } from 'astro/loaders';

interface Resource {
    href?: string;
    text: string;
    type?: string;
}

const ResourceSchema: z.ZodSchema<Resource> = z.strictObject({
    href: z.string().url().optional(),
    text: z.string(),
    type: z
        .enum([
            'app',
            'document',
            'docx',
            'image',
            'pdf',
            'playlist',
            'podcast',
            'video',
            'website',
            'website w/ video',
            'website with video',
            'website with videos',
            'xlsx'
        ])
        .optional(),
});

interface Requirement {
    children?: Requirement[];
    requirement?: string | number;
    resources?: Resource[];
    text: string;
}

const RequirementSchema: z.ZodSchema<Requirement> = z.strictObject({
    children: z.lazy(() => z.array(RequirementSchema).optional()),
    requirement: z.union([z.string(), z.number()]).optional(),
    resources: z.array(ResourceSchema).optional(),
    text: z.string(),
});

const events = defineCollection({
    loader: globLoader({
        pattern: '**/*.yaml',
        base: './src/data/events',
    }),
    schema: z.strictObject({
        end: z
            .string()
            .regex(/^\d{4}-\d{1,2}-\d{1,2}( \d{1,2}:\d{1,2})?$/)
            .optional(),
        hidden: z.boolean().optional(),
        host: z.string(),
        html: z.string().optional(),
        icon: z.string(),
        location: z.array(z.string()).optional(),
        meritBadges: z.array(z.string()).optional(),
        noticeHtml: z.string().optional(),
        noticeTile: z.string().optional(),
        registrationLink: z.string().url().optional(),
        start: z.string().regex(/^\d{4}-\d{1,2}-\d{1,2}( \d{1,2}:\d{1,2})?$/),
        testLabs: z.array(z.string()).optional(),
        title: z.string(),
    }),
});

const historicalMeritBadges = defineCollection({
    loader: fileLoader('./src/data/historical-merit-badges.yaml'),
    schema: z.strictObject({
        name: z.string(),
        active: z.boolean(),
    }),
});

// The requirements scouting.org shows, from the scraped page
const meritBadgeRequirements = defineCollection({
    loader: globLoader({
        pattern: '**/requirements.yaml',
        base: './src/data/merit-badges',
        generateId: data => data.entry.split('/')[0],
    }),
    schema: z.array(RequirementSchema),
});

// Every version Scoutbook has, from the Scouting America API. One entry per
// version, like "archery/2014" from archery/requirements-2014.yaml.
const meritBadgeRequirementsByYear = defineCollection({
    loader: globLoader({
        pattern: '*/requirements-*.yaml',
        base: './src/data/merit-badges',
        generateId: data =>
            data.entry.replace(/\/requirements-(\d+)\.yaml$/, '/$1'),
    }),
    schema: z.array(RequirementSchema),
});

// When each Scoutbook version of a merit badge's requirements is in effect
const meritBadgeVersions = defineCollection({
    loader: globLoader({
        pattern: '*/versions.yaml',
        base: './src/data/merit-badges',
        generateId: data => data.entry.split('/')[0],
    }),
    schema: z.array(
        z.strictObject({
            effective: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
            expires: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
            versionId: z.number(),
            year: z.number(),
        })
    ),
});

const meritBadgeResources = defineCollection({
    loader: globLoader({
        pattern: '**/resources.yaml',
        base: './src/data/merit-badges',
        generateId: data => data.entry.split('/')[0],
    }),
    schema: z.array(
        z.strictObject({
            description: z.string().optional(),
            name: z.string(),
            shortName: z.string().optional(),
            // Optional so a plain note (e.g., "There is no official ... pamphlet.") can sit in the list
            url: z.string().optional(),
        })
    ),
});

const meritBadges = defineCollection({
    loader: fileLoader('./src/data/merit-badges.yaml'),
    schema: z.strictObject({
        bucky: z.string().optional(),
        discontinuedDate: z.string().optional(),
        eagle: z.boolean().optional(),
        image: z.string(),
        name: z.string(),
        otherAwards: z.array(z.string()),
        ranks: z.array(z.string()),
        videoCode: z.string().optional(),
    }),
});

const otherAwardRequirements = defineCollection({
    loader: globLoader({
        pattern: '**/requirements.yaml',
        base: './src/data/other-awards',
        generateId: data => data.entry.split('/')[0],
    }),
    schema: z.array(RequirementSchema),
});

const otherAwards = defineCollection({
    loader: fileLoader('./src/data/other-awards.yaml'),
    schema: z.strictObject({
        bucky: z.string().optional(),
        image: z.string(),
        name: z.string(),
    }),
});

const scoutRankRequirements = defineCollection({
    loader: globLoader({
        pattern: '**/requirements.yaml',
        base: './src/data/scout-ranks',
        generateId: data => data.entry.split('/')[0],
    }),
    schema: z.array(RequirementSchema),
});

const scoutRanks = defineCollection({
    loader: fileLoader('./src/data/scout-ranks.yaml'),
    schema: z.strictObject({
        bucky: z.string(),
        image: z.string(),
        name: z.string(),
        rank: z.boolean(),
    }),
});

const testLabRequirements = defineCollection({
    loader: globLoader({
        pattern: '**/requirements.yaml',
        base: './src/data/test-labs',
        generateId: data => data.entry.split('/')[0],
    }),
    schema: z.array(RequirementSchema),
});

const testLabResources = defineCollection({
    loader: globLoader({
        pattern: '**/resources.yaml',
        base: './src/data/test-labs',
        generateId: data => data.entry.split('/')[0],
    }),
    schema: z.array(
        z.strictObject({
            description: z.string().optional(),
            name: z.string(),
            shortName: z.string().optional(),
            url: z.string(),
        })
    ),
});

const testLabs = defineCollection({
    loader: fileLoader('./src/data/test-labs.yaml'),
    schema: z.strictObject({
        expires: z.string(),
        image: z.string(),
        name: z.string(),
        patch: z.string().optional(),
        purchaseUrl: z.string().url().optional(),
        survey: z.string().url().optional(),
    }),
});

const updated = defineCollection({
    loader: fileLoader('./src/data/updated.json'),
    schema: z.record(z.string(), z.number()),
});

export const collections = {
    events,
    historicalMeritBadges,
    meritBadgeRequirements,
    meritBadgeRequirementsByYear,
    meritBadgeResources,
    meritBadgeVersions,
    meritBadges,
    otherAwardRequirements,
    otherAwards,
    scoutRankRequirements,
    scoutRanks,
    testLabRequirements,
    testLabResources,
    testLabs,
    updated,
};
