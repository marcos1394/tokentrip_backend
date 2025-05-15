import { Injectable, UnauthorizedException, Logger, Inject, OnModuleInit } from '@nestjs/common';
import { ConfigType } from '@nestjs/config';
import * as jwt from 'jsonwebtoken';
import * as jwksRsa from 'jwks-rsa'; // Asegúrate de tener los tipos: npm install --save-dev @types/jwks-rsa (si no los tienes ya)
import oauthProvidersConfig, {
  AllOAuthProviders,
  OAUTH_PROVIDERS_CONFIG_KEY,
} from '../config/oauth-providers.config';

export interface VerifiedJwtPayload {
  iss: string;
  sub: string;
  aud: string | string[];
  exp: number;
  iat: number;
  email?: string;
  name?: string;
  nonce?: string;
  picture?: string;
}

type SupportedProviderKey = keyof AllOAuthProviders;

@Injectable()
export class JwtVerificationService implements OnModuleInit {
  private readonly logger = new Logger(JwtVerificationService.name);
  private jwksClients: Map<SupportedProviderKey, jwksRsa.JwksClient> = new Map();

  constructor(
    @Inject(OAUTH_PROVIDERS_CONFIG_KEY)
    private readonly providersConfigTyped: ConfigType<typeof oauthProvidersConfig>,
  ) {}

  onModuleInit() {
    this.initializeJwksClients();
    this.logger.log('Clientes JWKS inicializados para los proveedores configurados.');
  }

  private initializeJwksClients() {
    for (const providerKey in this.providersConfigTyped) {
      if (Object.prototype.hasOwnProperty.call(this.providersConfigTyped, providerKey)) {
        const key = providerKey as SupportedProviderKey;
        const config = this.providersConfigTyped[key];

        if (config && config.jwksUri) {
          this.jwksClients.set(
            key,
            new jwksRsa.JwksClient({
              jwksUri: config.jwksUri,
              cache: true,
              cacheMaxEntries: 5,
              cacheMaxAge: 10 * 60 * 1000,
              rateLimit: true,
              jwksRequestsPerMinute: 5,
            }),
          );
          this.logger.log(`Cliente JWKS inicializado para el proveedor: ${key}`);
        } else {
          this.logger.warn(`Configuración JWKS incompleta o faltante para el proveedor: ${key}. Este proveedor no podrá verificar JWTs.`);
        }
      }
    }
  }

  private getKey(provider: SupportedProviderKey, header: jwt.JwtHeader, callback: jwt.SigningKeyCallback): void {
    const client = this.jwksClients.get(provider);
    if (!client) {
      this.logger.error(`Cliente JWKS no inicializado o no encontrado para el proveedor: ${provider}`);
      return callback(new Error(`JWKS client no configurado para el proveedor: ${provider}`));
    }

    if (!header.kid) {
      this.logger.warn(`El token JWT para el proveedor ${provider} no tiene 'kid' (Key ID) en el header.`);
      return callback(new Error('Token JWT no tiene kid en el header'));
    }

    client.getSigningKey(header.kid, (err, key) => {
      if (err) {
        this.logger.error(`Error obteniendo signing key para ${provider} (kid: ${header.kid}): ${err.message}`);
        return callback(err);
      }

      // --- CORRECCIÓN AQUÍ ---
      // Añadimos una comprobación explícita para 'key'
      if (!key) {
        this.logger.error(`Signing key no fue devuelta por el cliente JWKS para ${provider} (kid: ${header.kid}), aunque no hubo error explícito en la recuperación.`);
        return callback(new Error(`Signing key no encontrada para kid: ${header.kid} con el proveedor ${provider}`));
      }
      // --- FIN DE LA CORRECCIÓN ---

      const signingKey = key.getPublicKey();
      callback(null, signingKey);
    });
  }

  async verifyExternalToken(token: string, provider: SupportedProviderKey): Promise<VerifiedJwtPayload> {
    const providerConfig = this.providersConfigTyped[provider];

    if (!providerConfig) {
      this.logger.warn(`Intento de verificación para un proveedor no configurado: ${provider}`);
      throw new UnauthorizedException(`Proveedor OAuth no soportado o no configurado: ${provider}`);
    }

    if (!this.jwksClients.has(provider)) {
      this.logger.error(`Intento de verificar token para ${provider} pero el cliente JWKS no está inicializado.`);
      throw new UnauthorizedException(`Servicio de verificación no preparado para el proveedor: ${provider}.`);
    }

    return new Promise<VerifiedJwtPayload>((resolve, reject) => {
      jwt.verify(
        token,
        (header, callback) => this.getKey(provider, header, callback),
        {
          audience: providerConfig.clientId,
          issuer: providerConfig.issuerUri,
          algorithms: ['RS256'],
        },
        (err, decoded) => {
          if (err) {
            this.logger.error(`Error en la verificación de JWT para ${provider}: ${err.message}`, err);
            return reject(new UnauthorizedException(`JWT inválido o expirado para ${provider}: ${err.message}`));
          }
          this.logger.log(`JWT verificado exitosamente para ${provider}. Sub: ${(decoded as VerifiedJwtPayload).sub}`);
          resolve(decoded as VerifiedJwtPayload);
        },
      );
    });
  }
}