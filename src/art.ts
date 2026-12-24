import { houseBuilders } from './monstersHouse';
import { monsterBuilders } from './monstersNeon';
import type { MonsterBuilder, MonsterId } from './monsterTypes';

export { obstacleBuilders as obstacleArt, sceneryBuilders as sceneryArt } from './propsNeon';

export const monsterArt = { ...houseBuilders, ...monsterBuilders } as Record<MonsterId, MonsterBuilder>;
