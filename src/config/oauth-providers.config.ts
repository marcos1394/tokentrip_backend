import { registerAs } from '@nestjs/config';

/**
 * Interfaz para la configuración específica de un proveedor OAuth.
 * Estos son los datos necesarios para verificar los JWTs emitidos por el proveedor.
 */
export interface OAuthProviderConfig {
  /**
   * El Client ID de tu aplicación registrado con el proveedor OAuth.
   * Este DEBE COINCIDIR con el Client ID que tu frontend utiliza para
   * iniciar el flujo de autenticación con el proveedor (ej. para zkLogin).
   * Es usado para verificar el claim 'aud' (audience) del JWT.
   */
  clientId: string;

  /**
   * La URI del endpoint JWKS (JSON Web Key Set) del proveedor.
   * Desde aquí se obtienen las claves públicas para verificar la firma del JWT.
   */
  jwksUri: string;

  /**
   * La URI base del emisor (issuer) del JWT.
   * Usado para verificar el claim 'iss' (issuer) del JWT.
   * Importante: Asegúrate que coincida exactamente con el valor 'iss' en los JWTs
   * (a veces puede o no tener una barra diagonal al final).
   */
  issuerUri: string;
}

/**
 * Interfaz que agrupa las configuraciones de todos los proveedores OAuth soportados.
 * Las claves aquí (ej. 'google', 'facebook', 'twitch') DEBEN COINCIDIR con los valores
 * que el frontend enviará como `provider` en el DTO.
 */
export interface AllOAuthProviders {
  google: OAuthProviderConfig;
  facebook: OAuthProviderConfig;
  twitch: OAuthProviderConfig;
  // Puedes añadir más proveedores aquí si los necesitas en el futuro
  // apple?: OAuthProviderConfig;
}

// Nombre bajo el cual se registrará esta configuración en el ConfigModule de NestJS.
// Lo usarás para inyectar esta configuración en tus servicios.
export const OAUTH_PROVIDERS_CONFIG_KEY = 'oauthProviders';

/**
 * Función de fábrica para la configuración de los proveedores OAuth.
 * Utiliza `registerAs` de `@nestjs/config` para permitir la inyección de esta configuración
 * de forma tipada y organizada.
 * Lee las variables de entorno para obtener los valores sensibles (Client IDs).
 */
export default registerAs(OAUTH_PROVIDERS_CONFIG_KEY, (): AllOAuthProviders => {
  // Lista de variables de entorno requeridas para los proveedores habilitados.
  const requiredEnvVars: string[] = [
    'GOOGLE_CLIENT_ID_FOR_ZKLOGIN',
    'FACEBOOK_CLIENT_ID_FOR_ZKLOGIN',
    'TWITCH_CLIENT_ID_FOR_ZKLOGIN',
  ];

  // Validar que todas las variables de entorno requeridas estén presentes.
  for (const envVar of requiredEnvVars) {
    if (!process.env[envVar]) {
      // Si alguna variable requerida no está definida, lanza un error para detener el inicio de la aplicación.
      throw new Error(`La variable de entorno ${envVar} no está definida. Esta es necesaria para la configuración de los proveedores OAuth.`);
    }
  }

  // Si todas las validaciones pasan, procedemos a construir el objeto de configuración.
  // Usamos el operador de aserción no nula (!) porque ya hemos verificado que estas variables existen.
  return {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID_FOR_ZKLOGIN!, // Aserción no nula
      jwksUri: 'https://www.googleapis.com/oauth2/v3/certs',
      issuerUri: 'https://accounts.google.com', // Comúnmente es este, pero verifica el 'iss' en un token real de Google.
                                                // A veces, algunos proveedores pueden tener 'accounts.google.com/' (con slash al final).
    },
    facebook: {
      clientId: process.env.FACEBOOK_CLIENT_ID_FOR_ZKLOGIN!, // Aserción no nula
      // Nota: Facebook puede ser un poco más complejo para la verificación de tokens de servidor a servidor
      // y su JWKS URI puede no ser tan directa o pública como la de Google.
      // Asegúrate de que el token que recibes de Facebook (id_token) sea verificable con un JWKS.
      // Si Facebook solo te da un access_token, necesitarías llamar a su endpoint de debug_token o graph API.
      // Por ahora, asumimos que obtienes un id_token verificable vía JWKS.
      jwksUri: 'https://www.facebook.com/.well-known/jwks.json', // ¡VERIFICA LA URL OFICIAL DEL JWKS DE FACEBOOK!
      issuerUri: 'https://www.facebook.com', // Verifica el 'iss' en un token real de Facebook
    },
    twitch: {
      clientId: process.env.TWITCH_CLIENT_ID_FOR_ZKLOGIN!, // Aserción no nula
      jwksUri: 'https://id.twitch.tv/oauth2/keys', // URL oficial del JWKS de Twitch
      issuerUri: 'https://id.twitch.tv/oauth2', // Verifica el 'iss' en un token real de Twitch
    },
  };
});