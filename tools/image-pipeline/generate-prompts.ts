import * as fs from 'fs';
import * as path from 'path';

// ─── Configuration ───

export interface ImagePipelineConfig {
  /** Sport/theme name */
  sport: string;
  /** Art style for the cards */
  artStyle: 'retro trading card' | 'modern holographic' | 'comic book' | 'realistic photo' | 'anime';
  /** Types of images to generate per entity */
  cardTypes: ('action' | 'portrait')[];
  /** Custom pose suggestions by entity style/class */
  posesByStyle: Record<string, string[]>;
  /** Background setting */
  backgroundSetting: string;
  /** Additional style notes */
  styleNotes?: string;
}

export interface EntityData {
  id: string;
  name: string;
  nickname?: string;
  style?: string;
  physique?: string;
  attire?: string;
  signatureMove?: string;
  era?: string;
  team?: string;
  position?: string;
  /** Any extra attributes for prompt context */
  [key: string]: any;
}

// ─── Prompt Generation ───

function getActionPose(entity: EntityData, config: ImagePipelineConfig): string {
  const style = entity.style || 'default';
  const poses = config.posesByStyle[style] || config.posesByStyle['default'] || [
    'in a powerful action pose',
    'mid-action with intense focus',
    'performing their signature move',
  ];
  return poses[Math.floor(Math.random() * poses.length)];
}

function buildActionPrompt(entity: EntityData, config: ImagePipelineConfig): string {
  const pose = getActionPose(entity, config);
  const parts = [
    `A ${config.artStyle} style illustration of ${entity.name}`,
    entity.nickname ? `known as "${entity.nickname}"` : '',
    pose,
    entity.physique ? `with ${entity.physique} build` : '',
    entity.attire ? `wearing ${entity.attire}` : '',
    `in a ${config.backgroundSetting}`,
    config.styleNotes || '',
    'Dramatic lighting, vibrant colors, trading card energy.',
    'No text, no watermarks, no logos.',
  ];
  return parts.filter(Boolean).join('. ').replace(/\.\./g, '.');
}

function buildPortraitPrompt(entity: EntityData, config: ImagePipelineConfig): string {
  const parts = [
    `A ${config.artStyle} style portrait of ${entity.name}`,
    entity.nickname ? `"${entity.nickname}"` : '',
    'Close-up upper body shot, facing camera with confident expression',
    entity.physique ? `with ${entity.physique} build` : '',
    entity.attire ? `wearing ${entity.attire}` : '',
    'Clean background with subtle gradient',
    config.styleNotes || '',
    'Sharp details, professional lighting.',
    'No text, no watermarks, no logos.',
  ];
  return parts.filter(Boolean).join('. ').replace(/\.\./g, '.');
}

// ─── Main ───

function main() {
  const args = process.argv.slice(2);
  if (args.length < 2) {
    console.log('Usage: ts-node generate-prompts.ts <entities.json> <config.json> [output.txt]');
    console.log('');
    console.log('  entities.json  - JSON array of entity data (players, wrestlers, fighters)');
    console.log('  config.json    - ImagePipelineConfig JSON file');
    console.log('  output.txt     - Output prompts file (default: prompts.txt)');
    process.exit(1);
  }

  const entitiesPath = path.resolve(args[0]);
  const configPath = path.resolve(args[1]);
  const outputPath = path.resolve(args[2] || 'prompts.txt');

  const entities: EntityData[] = JSON.parse(fs.readFileSync(entitiesPath, 'utf-8'));
  const config: ImagePipelineConfig = JSON.parse(fs.readFileSync(configPath, 'utf-8'));

  const prompts: string[] = [];

  for (const entity of entities) {
    for (const cardType of config.cardTypes) {
      const prompt = cardType === 'action'
        ? buildActionPrompt(entity, config)
        : buildPortraitPrompt(entity, config);

      prompts.push(`${entity.id}|${cardType}|${prompt}`);
    }
  }

  fs.writeFileSync(outputPath, prompts.join('\n'), 'utf-8');
  console.log(`Generated ${prompts.length} prompts for ${entities.length} entities -> ${outputPath}`);
}

main();
