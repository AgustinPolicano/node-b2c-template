import { OAuth2Client } from 'google-auth-library';
import env from './env';

export const googleOAuth2Client = new OAuth2Client(
  env.GOOGLE_CLIENT_ID,
  env.GOOGLE_CLIENT_SECRET,
  `${env.BASE_URL}/auth/google/callback`
);

export const getGoogleAuthUrl = () => {
  return googleOAuth2Client.generateAuthUrl({
    access_type: 'offline',
    scope: ['profile', 'email'],
  });
};

export const verifyGoogleToken = async (code: string) => {
  const { tokens } = await googleOAuth2Client.getToken(code);
  googleOAuth2Client.setCredentials(tokens);
  
  const ticket = await googleOAuth2Client.verifyIdToken({
    idToken: tokens.id_token!,
    audience: env.GOOGLE_CLIENT_ID,
  });
  
  const payload = ticket.getPayload();
  if (!payload) {
    throw new Error('Invalid Google token');
  }
  
  return {
    googleId: payload.sub,
    email: payload.email!,
    firstName: payload.given_name || 'User',
    lastName: payload.family_name || '',
    picture: payload.picture,
  };
};