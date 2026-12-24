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

export async function resetDatabase(): Promise<void> {
    await connectToPlaywrightDb();
    await mongoose.connection.db?.dropDatabase();
    await UserModel.store(user1);
    await WorkspaceModel.store(user1PersonalWorkspace);
}

/**
 * Store the other users, workspaces and prototypes from the mock test data,
 * after resetting the database with resetDatabase().
 */
export async function storeAllTestData(): Promise<void> {
    for (const user of allUsers.filter(({ id }) => id !== user1.id)) {
        await UserModel.store(user);
    }
    for (const workspace of allWorkspaces.filter(
        ({ id }) => id !== user1PersonalWorkspace.id
    )) {
        await WorkspaceModel.store(workspace);
    }
    for (const prototype of allPrototypes) {
        await PrototypeModel.store(prototype);
    }
}

async function connectToPlaywrightDb(): Promise<void> {
    if (
        mongoose.connection.readyState === mongoose.ConnectionStates.connected
    ) {
        return;
    }

    await mongoose.connect(PLAYWRIGHT_MONGODB_URI, { runtimeAdapters: { os } });
}
