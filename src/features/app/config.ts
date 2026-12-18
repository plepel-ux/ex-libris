import Constants from 'expo-constants';
import { configureClient } from '../../sources/openLibrary/client';

export const APP_VERSION = Constants.expoConfig?.version ?? '0.0.0';
export const USER_AGENT = `ExLibris/${APP_VERSION} (private non-commercial Android app)`;

configureClient({ userAgent: USER_AGENT });
