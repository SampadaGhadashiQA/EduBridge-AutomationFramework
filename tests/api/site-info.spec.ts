import { test, expect } from '@playwright/test';
import type { APIRequestContext } from '@playwright/test';
import { MoodleApiClient, MoodleApiError } from '../../api/moodle-api-client';
import { generateStudentToken } from '../../api/moodle-auth';
import { config } from '../../config/env.config';

interface MoodleServiceFunction {
    name: string;
}

interface MoodleSiteInfo {
    sitename: string;
    username: string;
    userid: number;
    siteurl: string;
    functions: MoodleServiceFunction[];
    downloadfiles: boolean;
    uploadfiles: boolean;
}

interface MoodleFunctionInfo {
    username: string;
    functions: MoodleServiceFunction[];
}

const provisionedAdminFunctions = [
    'core_webservice_get_site_info',
    'core_course_create_courses',
    'core_course_get_courses_by_field',
    'core_course_get_categories',
    'enrol_manual_enrol_users',
    'core_user_get_users',
    'core_enrol_get_enrolled_users'
];

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null;
}

function parseMoodleBoolean(value: unknown, field: string, principal: string): boolean {
    if (typeof value === 'boolean') {
        return value;
    }
    if (value === 1) {
        return true;
    }
    if (value === 0) {
        return false;
    }

    throw new Error(
        `${principal} site-info field "${field}" must be a boolean or Moodle 0/1 value; received ${typeof value}`
    );
}

function parseFunctionInfo(value: unknown, principal: string): MoodleFunctionInfo {
    if (!isRecord(value)) {
        throw new Error(`${principal} site-info response must be an object`);
    }

    if (typeof value.username !== 'string') {
        throw new Error(`${principal} site-info field "username" must be a string`);
    }
    if (!Array.isArray(value.functions)) {
        throw new Error(`${principal} site-info field "functions" must be an array`);
    }

    const functions = value.functions.map((entry, index) => {
        if (!isRecord(entry) || typeof entry.name !== 'string' || !entry.name.trim()) {
            throw new Error(
                `${principal} site-info functions[${index}].name must be a non-empty string`
            );
        }
        return { name: entry.name };
    });

    return { username: value.username, functions };
}

function parseSiteInfo(value: unknown, principal: string): MoodleSiteInfo {
    if (!isRecord(value)) {
        throw new Error(`${principal} site-info response must be an object`);
    }

    const functionInfo = parseFunctionInfo(value, principal);
    const requiredString = (field: string): string => {
        const fieldValue = value[field];
        if (typeof fieldValue !== 'string') {
            throw new Error(
                `${principal} site-info field "${field}" must be a string`
            );
        }
        return fieldValue;
    };

    const sitename = requiredString('sitename');
    const siteurl = requiredString('siteurl');

    let parsedSiteUrl: URL;
    try {
        parsedSiteUrl = new URL(siteurl);
    } catch {
        throw new Error(`${principal} site-info field "siteurl" must be a valid URL`);
    }
    if (!['http:', 'https:'].includes(parsedSiteUrl.protocol)) {
        throw new Error(
            `${principal} site-info field "siteurl" must use HTTP or HTTPS`
        );
    }

    if (typeof value.userid !== 'number' || !Number.isFinite(value.userid)) {
        throw new Error(`${principal} site-info field "userid" must be a number`);
    }
    return {
        sitename,
        username: functionInfo.username,
        userid: value.userid,
        siteurl,
        functions: functionInfo.functions,
        downloadfiles: parseMoodleBoolean(value.downloadfiles, 'downloadfiles', principal),
        uploadfiles: parseMoodleBoolean(value.uploadfiles, 'uploadfiles', principal)
    };
}

async function requestSiteInfo(
    request: APIRequestContext,
    token: string,
    principal: string
): Promise<unknown> {
    if (!token.trim()) {
        throw new Error(`${principal} web-service token is not configured`);
    }

    const client = new MoodleApiClient(request, config.apiUrl, token);
    try {
        return await client.call('core_webservice_get_site_info');
    } catch (error) {
        if (
            (error instanceof MoodleApiError &&
                (error.errorcode === 'accessexception' ||
                    error.exception === 'webservice_access_exception')) ||
            (error instanceof Error &&
                /webservice_access_exception|accessexception/i.test(error.message))
        ) {
            throw new Error(
                `${principal} token cannot access core_webservice_get_site_info; verify token authorization and that the provisioning service includes this function.`
            );
        }
        throw error;
    }
}

test.describe('Moodle site information API', () => {
    test('TC-API-04: Admin Site Information Schema Validation', async ({
        request
    }) => {
        const response = await requestSiteInfo(request, config.adminToken, 'Admin');
        const siteInfo = parseSiteInfo(response, 'Admin');

        expect(siteInfo.username).toBe(config.users.admin);
        console.log('TC-API-04: Admin site-info schema and username validated');
    });

    test('TC-API-05: Student Site Information Schema Validation', async ({
        request
    }) => {
        const studentToken = await generateStudentToken(request);
        const response = await requestSiteInfo(request, studentToken, 'Student');
        const siteInfo = parseSiteInfo(response, 'Student');

        expect(siteInfo.username).toBe(config.users.student);
        console.log('TC-API-05: Student site-info schema and username validated');
    });

    test('TC-API-06: Allowed Functions Match Admin Token', async ({
        request
    }) => {
        const response = await requestSiteInfo(request, config.adminToken, 'Admin');
        const siteInfo = parseFunctionInfo(response, 'Admin');
        expect(siteInfo.username).toBe(config.users.admin);
        const allowedFunctions = new Set(
            siteInfo.functions.map((serviceFunction) => serviceFunction.name)
        );
        const missingFunctions = provisionedAdminFunctions.filter(
            (functionName) => !allowedFunctions.has(functionName)
        );

        expect(
            missingFunctions,
            `Admin token is missing configured service functions: ${missingFunctions.join(', ')}`
        ).toEqual([]);
        console.log('TC-API-06: Admin token exposes the configured service functions');
    });

    test('TC-API-07: Allowed Functions Match Student Token', async ({
        request
    }) => {
        const studentToken = await generateStudentToken(request);
        const response = await requestSiteInfo(request, studentToken, 'Student');
        const siteInfo = parseFunctionInfo(response, 'Student');
        expect(siteInfo.username).toBe(config.users.student);
        const studentFunctionNames = siteInfo.functions.map(
            (serviceFunction) => serviceFunction.name
        );

        expect(studentFunctionNames).toContain('core_webservice_get_site_info');
        expect(new Set(studentFunctionNames).size).toBe(studentFunctionNames.length);
        console.log(
            `TC-API-07: Student token reports ${studentFunctionNames.length} permitted functions, including site info`
        );
    });
});
