/**
 * dsh-ultramath 最小类型声明（plugin_check 合规用，宽松类型）。
 * 与 lib/index.js 的导出保持一致；类型从宽（unknown/宽松签名），
 * 不作为运行时契约，仅满足「types 未声明」检查。
 */

/** 稳定 cordis 插件名。 */
export const name: string;

/** 公告区块依赖 systemPrompt 装配。 */
export const inject: string[];

/** 插件配置 schema（schemastery）。 */
export const Config: unknown;

/** 挂载插件：同步 presets/skills 到 DSH 发现根并公告。 */
export function apply(ctx: unknown, config: unknown): void;

/** 面向模型的公告文案。 */
export function ultramathGuidance(): string;

/** 本包内打包预设树的绝对路径。 */
export function bundledPresetsRoot(): string;

/** 本包根目录（含 SKILL.md 与 skills/ 技能资源）。 */
export function bundledSkillSourceRoot(): string;

/** 从实时环境解析 DSH 主目录。 */
export function dshHome(): string;

/** 幂等同步预设树，返回 { synced, current, failed, retired }。 */
export function syncPresetTrees(sourceRoot: unknown, targetRoot: unknown, retire?: string[]): unknown;

/** 校验 agent.cordis.yml 结构契约，返回问题列表（空数组=合法）。 */
export function validateAgentCordis(text: string): string[];

/** 幂等同步技能树，返回 { synced, current, failed, retired }。 */
export function syncSkillTrees(sourceRoot: unknown, targetRoot: unknown, retire?: string[]): unknown;

/** 校验主入口 SKILL.md 结构契约，返回问题列表（空数组=合法）。 */
export function validateSkillMarkdown(text: string): string[];
