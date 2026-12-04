import { runKeygen } from '@/shared/exec';
import { logger } from '@/shared/logger';

export async function generateLicense(orgName: string): Promise<string> {
  const output = await runKeygen(['license', orgName]);
  const match = output.match(/^license:\s*([0-9A-F-]+)$/i);
  const license = match?.[1];
  if (!license) {
    logger.error('license.generate.failed', {
      actor: 'system',
      meta: { orgName, output },
      error: 'unexpected_keygen_output',
    });
    throw new Error(`Неожиданный вывод keygen: ${output}`);
  }
  logger.info('license.generate', { actor: 'system', meta: { orgName, license } });
  return license;
}