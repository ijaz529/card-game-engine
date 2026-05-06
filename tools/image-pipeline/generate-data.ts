import * as fs from 'fs';
import * as path from 'path';

/**
 * Card Data Generator
 *
 * Takes raw entity data and a stat mapping config to produce
 * a cards.json file compatible with the framework's Card type.
 *
 * Usage:
 *   ts-node generate-data.ts <entities.json> <stat-mapping.json> [output.json]
 *
 * entities.json: Array of raw entity objects with arbitrary fields
 * stat-mapping.json: Maps raw fields to framework stat keys + star rating formula
 */

interface StatMapping {
  /** Maps framework stat key -> raw entity field name */
  statFields: Record<string, string>;
  /** Maps framework metadata key -> raw entity field name */
  metadataFields: Record<string, string>;
  /** Field to use as card name */
  nameField: string;
  /** Field to use as nickname (optional) */
  nicknameField?: string;
  /** Field to use as card ID (will be kebab-cased) */
  idField: string;
  /** Field to use as category (optional) */
  categoryField?: string;
  /** Star rating configuration */
  starRating: {
    /** Raw field to use for rating calculation */
    ratingField: string;
    /** Min/max of the raw rating values */
    rawMin: number;
    rawMax: number;
    /** Target star range */
    starMin: number;
    starMax: number;
  };
  /** Image URL template (use {id} placeholder) */
  imageUrlTemplate: string;
  /** Thumbnail URL template */
  thumbnailUrlTemplate?: string;
}

function toKebabCase(str: string): string {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function calculateStarRating(
  rawValue: number,
  config: StatMapping['starRating'],
): number {
  const normalized = (rawValue - config.rawMin) / (config.rawMax - config.rawMin);
  const clamped = Math.max(0, Math.min(1, normalized));
  const stars = config.starMin + clamped * (config.starMax - config.starMin);
  return Math.round(stars * 2) / 2; // Round to nearest 0.5
}

function main() {
  const args = process.argv.slice(2);
  if (args.length < 2) {
    console.log('Usage: ts-node generate-data.ts <entities.json> <stat-mapping.json> [output.json]');
    console.log('');
    console.log('  entities.json     - Raw entity data array');
    console.log('  stat-mapping.json - Maps raw fields to framework Card fields');
    console.log('  output.json       - Output cards.json (default: cards.json)');
    process.exit(1);
  }

  const entitiesPath = path.resolve(args[0]);
  const mappingPath = path.resolve(args[1]);
  const outputPath = path.resolve(args[2] || 'cards.json');

  const entities: any[] = JSON.parse(fs.readFileSync(entitiesPath, 'utf-8'));
  const mapping: StatMapping = JSON.parse(fs.readFileSync(mappingPath, 'utf-8'));

  const cards = entities.map((entity) => {
    const id = toKebabCase(String(entity[mapping.idField] || entity.name));

    // Build stats
    const stats: Record<string, any> = {};
    for (const [statKey, rawField] of Object.entries(mapping.statFields)) {
      stats[statKey] = entity[rawField] ?? 0;
    }

    // Build metadata
    const metadata: Record<string, any> = {};
    for (const [metaKey, rawField] of Object.entries(mapping.metadataFields)) {
      metadata[metaKey] = entity[rawField] ?? '';
    }

    // Star rating
    const ratingRaw = entity[mapping.starRating.ratingField] ?? 50;
    const starRating = calculateStarRating(ratingRaw, mapping.starRating);

    return {
      cardId: id,
      name: entity[mapping.nameField] || 'Unknown',
      nickname: mapping.nicknameField ? entity[mapping.nicknameField] : undefined,
      imageUrl: mapping.imageUrlTemplate.replace('{id}', id),
      thumbnailUrl: (mapping.thumbnailUrlTemplate || mapping.imageUrlTemplate).replace('{id}', id),
      starRating,
      category: mapping.categoryField ? entity[mapping.categoryField] : undefined,
      stats,
      metadata,
    };
  });

  fs.writeFileSync(outputPath, JSON.stringify(cards, null, 2), 'utf-8');
  console.log(`Generated ${cards.length} cards -> ${outputPath}`);

  // Generate seed script
  const seedPath = outputPath.replace('.json', '-seed.ts');
  const seedContent = `import * as fs from 'fs';
import * as path from 'path';

/**
 * Auto-generated seed script.
 * Run: ts-node ${path.basename(seedPath)}
 */
async function seed(cardModel: any) {
  const cards = JSON.parse(
    fs.readFileSync(path.join(__dirname, '${path.basename(outputPath)}'), 'utf-8'),
  );

  let inserted = 0;
  let skipped = 0;

  for (const card of cards) {
    const existing = await cardModel.findOne({ cardId: card.cardId });
    if (existing) { skipped++; continue; }
    await cardModel.create(card);
    inserted++;
  }

  console.log(\`Seed complete: \${inserted} inserted, \${skipped} skipped\`);
}

export { seed };
`;

  fs.writeFileSync(seedPath, seedContent, 'utf-8');
  console.log(`Generated seed script -> ${seedPath}`);
}

main();
