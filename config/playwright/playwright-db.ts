import mongoose from 'mongoose';
import os from 'os';

import { PrototypeModel } from '../../src/database/models/prototype-model';
import { UserModel } from '../../src/database/models/user-model';
import { WorkspaceModel } from '../../src/database/models/workspace-model';
import {
    allPrototypes,
    allUsers,
    allWorkspaces,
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
}

/**
 * Store all the users, workspaces and prototypes from the mock test data.
 */
export async function storeAllTestData(): Promise<void> {
    for (const user of allUsers) {
        await UserModel.store(user);
    }
    for (const workspace of allWorkspaces) {
        await WorkspaceModel.store(workspace);
    }
    for (const prototype of allPrototypes) {
        await PrototypeModel.store(prototype);
    }
}

/**
 * Store user1 and their personal workspace, so that tests can sign in.
 */
export async function storeUser1(): Promise<void> {
    await UserModel.store(user1);
    await WorkspaceModel.store(user1PersonalWorkspace);
}

async function connectToPlaywrightDb(): Promise<void> {
    if (
        mongoose.connection.readyState === mongoose.ConnectionStates.connected
    ) {
        return;
    }

    await mongoose.connect(PLAYWRIGHT_MONGODB_URI, { runtimeAdapters: { os } });
}
