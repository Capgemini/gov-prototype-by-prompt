import mongoose from 'mongoose';

import { IPrototypeData, IUser, IWorkspace } from '../src/types';

// IDs
const userId1 = new mongoose.Types.ObjectId();
const userId2 = new mongoose.Types.ObjectId();
const user1PersonalWorkspaceId = new mongoose.Types.ObjectId();
const user2PersonalWorkspaceId = new mongoose.Types.ObjectId();
const workspaceId3 = new mongoose.Types.ObjectId();
const workspaceId4 = new mongoose.Types.ObjectId();
const prototypeId1 = new mongoose.Types.ObjectId();
const prototypeId2 = new mongoose.Types.ObjectId();
const prototypeId3 = new mongoose.Types.ObjectId();
const prototypeId4 = new mongoose.Types.ObjectId();
const prototypeId5 = new mongoose.Types.ObjectId();

// Users
// password is password123
const user1: IUser = {
    _id: userId1 as unknown as mongoose.Schema.Types.ObjectId,
    createdAt: new Date(),
    email: 'test1@example.com',
    id: userId1.toString(),
    isActive: true,
    isAdmin: false,
    name: 'Test User 1',
    passwordHash:
        // eslint-disable-next-line @cspell/spellchecker
        '$2b$10$jEKx6mbVrQNFq2G17LescO3eOMa.gTRaMhlP.Bd.d/qHXBoirZ0Qu',
    personalWorkspaceId: user1PersonalWorkspaceId.toString(),
    updatedAt: new Date(),
};
const user2 = {
    ...user1,
    _id: userId2 as unknown as mongoose.Schema.Types.ObjectId,
    email: 'test2@example.com',
    id: userId2.toString(),
    name: 'Test User 2',
    personalWorkspaceId: user2PersonalWorkspaceId.toString(),
};

// Prototypes
const prototypeData1: IPrototypeData = {
    _id: prototypeId1 as unknown as mongoose.Schema.Types.ObjectId,
    changesMade: 'Updated JSON',
    createdAt: new Date(),
    creatorUserId: user1.id,
    designSystem: 'GOV.UK',
    firstPrompt: 'Describe your form',
    generatedFrom: 'text',
    id: prototypeId1.toString(),
    json: {
        before_you_start: 'Read this before you start.',
        changes_made: 'Initial creation',
        description: 'A test prototype form',
        duration: 10,
        explanation: 'This is a test explanation.',
        form_type: 'test',
        questions: [
            {
                answer_type: 'text',
                next_question_value: 2,
                question_text: 'What is your name?',
                required: true,
            },
            {
                answer_type: 'text',
                next_question_value: -1,
                question_text: 'What is your job role?',
                required: true,
            },
        ],
        show_progress_indicators: true,
        suggestions: ['Add a question', 'Change the title'],
        title: 'Test Prototype 1',
        what_happens_next: 'You will see a confirmation page.',
    },
    livePrototypePublic: false,
    livePrototypePublicPassword: '',
    previousId: undefined,
    prompt: 'Create a form to ask for a name',
    sharedWithUserIds: [],
    updatedAt: new Date(),
    workspaceId: user1PersonalWorkspaceId.toString(),
};
const prototypeData2: IPrototypeData = {
    ...prototypeData1,
    _id: prototypeId2 as unknown as mongoose.Schema.Types.ObjectId,
    id: prototypeId2.toString(),
    json: {
        ...prototypeData1.json,
        changes_made: 'Updated to prototype 2',
        questions: [
            {
                answer_type: 'text',
                next_question_value: 2,
                question_text: 'What is your name?',
                required: true,
            },
            {
                answer_type: 'text',
                next_question_value: -1,
                question_text: 'What is your job role?',
                required: true,
            },
        ],
        title: 'Test Prototype 2',
    },
    previousId: prototypeId1.toString(),
    workspaceId: workspaceId3.toString(),
};
const prototypeData3 = {
    ...prototypeData1,
    _id: prototypeId3 as unknown as mongoose.Schema.Types.ObjectId,
    creatorUserId: userId2.toString(),
    id: prototypeId3.toString(),
    json: {
        ...prototypeData1.json,
        questions: [
            {
                answer_type: 'branching_choice',
                next_question_value: 2,
                options_branching: [
                    {
                        next_question_value: 2,
                        text_value: 'Yes',
                    },
                    {
                        next_question_value: -1,
                        text_value: 'No',
                    },
                ],
                question_text: 'Do you have a job?',
                required: true,
            },
            {
                answer_type: 'text',
                next_question_value: -1,
                options: [],
                question_text: 'What is your job role?',
                required: true,
            },
        ],
        title: 'Test Prototype 3',
    },
    livePrototypePublic: true,
    sharedWithUserIds: [userId2.toString()],
    workspaceId: workspaceId3.toString(),
};
const prototypeData4: IPrototypeData = {
    ...prototypeData1,
    _id: prototypeId4 as unknown as mongoose.Schema.Types.ObjectId,
    creatorUserId: userId2.toString(),
    id: prototypeId4.toString(),
    json: {
        ...prototypeData1.json,
        title: 'Test Prototype 4',
    },
    livePrototypePublic: true,
    livePrototypePublicPassword: 'password123',
    sharedWithUserIds: [],
    workspaceId: new mongoose.Types.ObjectId().toString(),
};
// One question of every answer type, ending with a branching question
const answerTypes = [
    'address',
    'bank_details',
    'country',
    'date',
    'date_of_birth',
    'email',
    'emergency_contact_details',
    'file_upload',
    'gbp_currency_amount',
    'multiple_choice',
    'name',
    'national_insurance_number',
    'nationality',
    'passport_information',
    'phone_number',
    'single_choice',
    'tax_code',
    'text',
    'text_area',
    'vat_registration_number',
];
const prototypeData5: IPrototypeData = {
    ...prototypeData1,
    _id: prototypeId5 as unknown as mongoose.Schema.Types.ObjectId,
    creatorUserId: userId2.toString(),
    id: prototypeId5.toString(),
    json: {
        ...prototypeData1.json,
        questions: [
            ...answerTypes.map((answerType, index) => ({
                answer_type: answerType,
                next_question_value: index + 2,
                options: ['Red', 'Green', 'Blue'],
                question_text: `Question about ${answerType}`,
                required: true,
            })),
            {
                answer_type: 'branching_choice',
                next_question_value: undefined,
                options_branching: [
                    { next_question_value: -1, text_value: 'Yes' },
                    { next_question_value: -1, text_value: 'No' },
                ],
                question_text: 'Question about branching_choice',
                required: true,
            },
        ],
        title: 'Test Prototype 5',
    },
    livePrototypePublic: true,
    sharedWithUserIds: [],
    workspaceId: new mongoose.Types.ObjectId().toString(),
};

// Workspaces
const user1PersonalWorkspace: IWorkspace = {
    _id: user1PersonalWorkspaceId as unknown as mongoose.Schema.Types.ObjectId,
    createdAt: new Date(),
    id: user1PersonalWorkspaceId.toString(),
    isPersonalWorkspace: true,
    name: 'Test User 1 Personal Workspace',
    updatedAt: new Date(),
    userIds: [user1.id],
};
const user2PersonalWorkspace: IWorkspace = {
    ...user1PersonalWorkspace,
    _id: user2PersonalWorkspaceId as unknown as mongoose.Schema.Types.ObjectId,
    id: user2PersonalWorkspaceId.toString(),
    name: 'Test User 2 Personal Workspace',
    userIds: [user2.id],
};
const workspace3: IWorkspace = {
    _id: workspaceId3 as unknown as mongoose.Schema.Types.ObjectId,
    createdAt: new Date(),
    id: workspaceId3.toString(),
    isPersonalWorkspace: false,
    name: 'Workspace Three',
    updatedAt: new Date(),
    userIds: [user1.id, new mongoose.Types.ObjectId().toString()],
};
const workspace4: IWorkspace = {
    ...workspace3,
    _id: workspaceId4 as unknown as mongoose.Schema.Types.ObjectId,
    id: workspaceId4.toString(),
    name: 'Workspace Four',
    userIds: [user1.id],
};

// Collections of all
const allUsers = [user1, user2];
const allPrototypes: IPrototypeData[] = [
    prototypeData1,
    prototypeData2,
    prototypeData3,
    prototypeData4,
    prototypeData5,
];
const allWorkspaces: IWorkspace[] = [
    user1PersonalWorkspace,
    user2PersonalWorkspace,
    workspace3,
    workspace4,
];

export {
    allPrototypes,
    allUsers,
    allWorkspaces,
    prototypeData1,
    prototypeData2,
    prototypeData3,
    prototypeData4,
    prototypeData5,
    prototypeId1,
    prototypeId2,
    prototypeId3,
    prototypeId4,
    user1,
    user1PersonalWorkspace,
    user1PersonalWorkspaceId,
    user2,
    user2PersonalWorkspace,
    user2PersonalWorkspaceId,
    userId1,
    userId2,
    workspace3,
    workspace4,
    workspaceId3,
    workspaceId4,
};
