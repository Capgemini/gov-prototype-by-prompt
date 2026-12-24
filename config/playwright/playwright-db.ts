import mongoose, { ObjectId } from 'mongoose';
import os from 'os';

import {
    IPrototypeData,
    IUser,
    Prototype,
    User,
    Workspace,
} from '../../src/types/schemas';
import {
    allPrototypes,
    allUsers,
    allWorkspaces,
    prototypeData5,
    user1,
    user1PersonalWorkspace,
} from '../mockTestData';
import { PLAYWRIGHT_MONGODB_URI } from './playwright-test-env';

export async function disconnectPlaywrightDb(): Promise<void> {
    if (
        mongoose.connection.readyState === mongoose.ConnectionStates.connected
    ) {
        await mongoose.disconnect();
    }
}

/**
 * Empty the database. Follow with storeUser1() or storeAllTestData() to add
 * the test data that the tests need.
 */
export async function resetDatabase(): Promise<void> {
    await connectToPlaywrightDb();
    await mongoose.connection.db?.dropDatabase();
    // Dropping the database also drops the indexes, so create the unique index
    // on user emails again. The other indexes only affect performance.
    await User.syncIndexes();
}

/**
 * Store all the users, workspaces and prototypes from the mock test data.
 */
export async function storeAllTestData(): Promise<void> {
    await connectToPlaywrightDb();
    await User.bulkWrite(upsertOperations(allUsers));
    await Workspace.bulkWrite(upsertOperations(allWorkspaces));
    await Prototype.bulkWrite(upsertOperations(allPrototypes));
}

/**
 * Store user1 and their personal workspace, so that tests can sign in.
 */
export async function storeUser1(): Promise<void> {
    await connectToPlaywrightDb();
    await User.bulkWrite(upsertOperations([user1]));
    await Workspace.bulkWrite(upsertOperations([user1PersonalWorkspace]));
}

/**
 * Update prototypeData5, which has every type of question, e.g. to change its
 * design system. It must already be stored.
 * @param {object} updates The fields to update.
 */
export async function updatePrototype5(
    updates: Partial<Pick<IPrototypeData, 'designSystem'>>
): Promise<void> {
    await connectToPlaywrightDb();
    await Prototype.updateOne({ _id: prototypeData5._id }, updates);
}

/**
 * Update user1, e.g. to make them an admin. They must already be stored.
 * @param {Partial<IUser>} updates The fields to update.
 */
export async function updateUser1(updates: Partial<IUser>): Promise<void> {
    await connectToPlaywrightDb();
    await User.updateOne({ email: user1.email }, updates);
}

async function connectToPlaywrightDb(): Promise<void> {
    if (
        mongoose.connection.readyState === mongoose.ConnectionStates.connected
    ) {
        return;
    }

    await mongoose.connect(PLAYWRIGHT_MONGODB_URI, { runtimeAdapters: { os } });
}

/**
 * Bulk write operations that insert the documents, or replace them if they
 * already exist, so that test data can be stored more than once.
 */
function upsertOperations<T extends { _id: ObjectId }>(documents: T[]) {
    return documents.map(({ _id, ...replacement }) => ({
        replaceOne: { filter: { _id }, replacement, upsert: true },
    }));
}
