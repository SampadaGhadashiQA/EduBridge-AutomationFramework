import { APIRequestContext } from '@playwright/test';

export class MoodleApiError extends Error {
  readonly errorcode: string;
  readonly exception?: string;
  readonly httpStatus: number;
  readonly responseBody: unknown;

  constructor(options: {
    errorcode: string;
    exception?: string;
    message: string;
    httpStatus: number;
    responseBody: unknown;
  }) {
    super(options.message);
    this.name = 'MoodleApiError';
    this.errorcode = options.errorcode;
    this.exception = options.exception;
    this.httpStatus = options.httpStatus;
    this.responseBody = options.responseBody;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export class MoodleApiClient {
  constructor(
    private request: APIRequestContext,
    private apiUrl: string,
    private token: string
  ) {}

  async call(
    wsfunction: string,
    params: Record<string, string> = {}
  ): Promise<unknown> {
    const response = await this.request.post(this.apiUrl, {
      form: {
        wstoken: this.token,
        wsfunction,
        moodlewsrestformat: 'json',
        ...params,
      },
    });

    let responseBody: unknown;
    try {
      responseBody = await response.json();
    } catch {
      throw new Error(
        `Moodle API returned a non-JSON response (HTTP ${response.status()})`
      );
    }

    if (isRecord(responseBody) && ('exception' in responseBody || 'errorcode' in responseBody)) {
      if (
        typeof responseBody.errorcode === 'string' &&
        typeof responseBody.message === 'string'
      ) {
        throw new MoodleApiError({
          errorcode: responseBody.errorcode,
          exception:
            typeof responseBody.exception === 'string'
              ? responseBody.exception
              : undefined,
          message: responseBody.message,
          httpStatus: response.status(),
          responseBody,
        });
      }

      throw new Error(
        `Moodle API returned an error response (HTTP ${response.status()})`
      );
    }

    if (!response.ok()) {
      throw new Error(`Moodle API HTTP error: ${response.status()}`);
    }

    return responseBody;
  }
}