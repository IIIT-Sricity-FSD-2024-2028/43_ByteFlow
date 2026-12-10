// Rules shared by the work services.
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { EntityManager, In, IsNull } from 'typeorm';
import { User } from '../users/user.entity';
import { Employment, WageRule } from './farm-ops.entity';
import { todayIst } from '../crops/logic/dates';
import { ruleOn } from './wage-math';

export const fail = (message: string): never => { throw new BadRequestException(message); };

export async function names(manager: EntityManager, ids: number[]) {
  const users = ids.length ? await manager.findBy(User, { id: In([...new Set(ids)]) }) : [];
  return new Map(users.map((u) => [u.id, { id: u.id, name: u.name, phone: u.phone }]));
}

/** The worker's current employment, or null. */
export const activeEmployment = (manager: EntityManager, workerId: number) => manager.findOneBy(Employment, { workerId, endedAt: IsNull() });

export const activeStaff = (manager: EntityManager, farmerId: number) => manager.findBy(Employment, { farmerId, endedAt: IsNull() });

export async function myJob(manager: EntityManager, workerId: number) {
  return (await activeEmployment(manager, workerId)) ?? fail('You are not working for a farmer yet.');
}

export async function myEmployee(manager: EntityManager, farmerId: number, workerId: number) {
  const job = await manager.findOneBy(Employment, { farmerId, workerId, endedAt: IsNull() });
  if (!job) throw new NotFoundException('That worker is not on your farm.');
  return job;
}

/** Wage rules recorded for the state the farm is in. */
export async function farmRules(manager: EntityManager, farmerId: number): Promise<WageRule[]> {
  const [place] = await manager.query('SELECT state FROM farm_locations WHERE farmer_id = $1', [farmerId]);
  if (!place?.state) return [];
  return manager.createQueryBuilder(WageRule, 'r').where('lower(trim(r.state)) = lower(trim(:state))', { state: place.state }).getMany();
}

/** An agreed wage may not be below the minimum recorded for the farm's state. */
export async function checkWage(manager: EntityManager, farmerId: number, dailyWage: number) {
  const rule = ruleOn(await farmRules(manager, farmerId), todayIst());
  if (rule?.minimumDailyWage && dailyWage < rule.minimumDailyWage) fail(`The daily wage cannot be below the recorded minimum of ₹${rule.minimumDailyWage} for ${rule.state}.`);
}

/** Turns a unique-index violation into a message a person can act on. */
export async function once<T>(work: Promise<T>, message: string): Promise<T> {
  try { return await work; } catch (error: any) {
    if (error?.code === '23505' || error?.driverError?.code === '23505') fail(message);
    throw error;
  }
}
