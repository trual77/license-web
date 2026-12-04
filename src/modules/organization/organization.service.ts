import { generateLicense } from '@/modules/license/license.service';
import * as repo from './organization.repository';

export async function createOrganization(name: string) {
  const existing = await repo.findByName(name);
  if (existing) {
    throw new Error('Организация с таким названием уже существует');
  }

  const license = await generateLicense(name);
  return repo.insertOrganization({ name, license });
}
