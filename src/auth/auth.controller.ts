import {
    Controller,
    Post,
    Body,
    HttpException,
    HttpStatus,
    Logger,
    BadRequestException,
    UnauthorizedException, // Importa UnauthorizedException
  } from '@nestjs/common';
  
  // Servicios que hemos creado
  import { SaltService } from './salt.service';
  import { UserService } from '../users/user.service'; // Ajusta si UserService está en otra ruta
  import { JwtVerificationService, VerifiedJwtPayload } from './jwt-verification.service';
  
  // Tipos de configuración para validar el proveedor
  import { AllOAuthProviders } from '../config/oauth-providers.config'; // Ajusta si tu config está en otra ruta
  
  // Define el tipo para las claves de los proveedores (google, facebook, twitch)
  type SupportedProviderKey = keyof AllOAuthProviders;
  
  /**
   * DTO (Data Transfer Object) para el cuerpo de la solicitud de inicio de zkLogin.
   * Define la estructura esperada de los datos que envía el frontend.
   * Para una aplicación en producción, considera usar class-validator para validaciones automáticas.
   */
  interface ZkLoginInitiateDto {
    jwt: string; // El id_token JWT obtenido del proveedor OAuth en el frontend
    provider: SupportedProviderKey; // El nombre del proveedor (ej. 'google', 'facebook', 'twitch')
    // Opcional: El nonce original que el frontend envió al proveedor OAuth.
    // Es una buena práctica de seguridad verificarlo si el proveedor lo incluye en el id_token.
    // originalNonce?: string;
  }
  
  @Controller('auth') // Define la ruta base para este controlador (ej. /auth)
  export class AuthController {
    private readonly logger = new Logger(AuthController.name);
  
    constructor(
      private readonly saltService: SaltService,
      private readonly userService: UserService,
      private readonly jwtVerificationService: JwtVerificationService,
    ) {}
  
    /**
     * Endpoint para iniciar el proceso de zkLogin.
     * El frontend llama a este endpoint después de obtener un id_token de un proveedor OAuth.
     * Este endpoint verifica el token, encuentra o crea un usuario, y devuelve el salt necesario.
     *
     * @param zkLoginDto Los datos enviados por el frontend (JWT y proveedor).
     * @returns Un objeto que contiene el salt del usuario.
     */
    @Post('zklogin/initiate') // Ruta completa: /auth/zklogin/initiate
    async initiateZkLogin(@Body() zkLoginDto: ZkLoginInitiateDto): Promise<{ salt: string }> {
      this.logger.log(`Recibida solicitud para iniciar zkLogin con proveedor: ${zkLoginDto.provider}`);
  
      const { jwt: idToken, provider /*, originalNonce */ } = zkLoginDto;
  
      // Validación básica de entrada
      if (!idToken) {
        throw new BadRequestException('El campo "jwt" (id_token) es requerido.');
      }
      if (!provider) {
        throw new BadRequestException('El campo "provider" es requerido.');
      }
      // Aquí podrías validar que `provider` es uno de los soportados (google, facebook, twitch)
      // aunque el tipado `SupportedProviderKey` ya ayuda a nivel de TypeScript.
  
      let verifiedPayload: VerifiedJwtPayload;
      try {
        // 1. Verificar el JWT externo (id_token)
        verifiedPayload = await this.jwtVerificationService.verifyExternalToken(idToken, provider);
        this.logger.log(`JWT verificado para proveedor ${provider}. Subject (sub): ${verifiedPayload.sub}`);
      } catch (error) {
        this.logger.error(`Fallo en la verificación del JWT para ${provider}: ${error.message}`, error.stack);
        // JwtVerificationService ya lanza UnauthorizedException, pero podemos interceptar y relanzar si es necesario.
        if (error instanceof UnauthorizedException) {
          throw error; // Relanza la excepción específica
        }
        // Si es otro tipo de error no esperado de la verificación
        throw new HttpException(
          `Falló la verificación del JWT: ${error.message}`,
          HttpStatus.UNAUTHORIZED, // O HttpStatus.INTERNAL_SERVER_ERROR si el error no fue de autorización
        );
      }
  
      // Opcional (pero recomendado si el proveedor lo soporta y lo usaste en el frontend): Verificar el nonce
      // if (originalNonce && verifiedPayload.nonce && verifiedPayload.nonce !== originalNonce) {
      //   this.logger.warn(
      //     `Discrepancia de Nonce para ${provider}! Esperado: ${originalNonce}, Recibido en JWT: ${verifiedPayload.nonce}`
      //   );
      //   throw new UnauthorizedException('Discrepancia de Nonce. Posible ataque de Replay.');
      // }
  
      try {
        // 2. Encontrar o crear el usuario en tu base de datos local
        // Se usan los claims del JWT verificado (sub, email, name, picture, etc.)
        const user = await this.userService.findOrCreateByProviderDetails(
          provider,
          verifiedPayload.sub, // El 'sub' es el ID único del usuario para ese proveedor
          verifiedPayload.email,
          verifiedPayload.name,
          verifiedPayload.picture, // Asumiendo que 'picture' es el claim para la URL de imagen de perfil
        );
        this.logger.log(`Usuario encontrado/creado con ID local: ${user.id} para proveedor ${provider} y sub ${verifiedPayload.sub}`);
  
        // 3. Obtener o crear el salt para este usuario
        const salt = await this.saltService.getOrCreateSalt(user);
        this.logger.log(`Salt obtenido/generado para usuario ${user.id}.`);
  
        // 4. Devolver el salt al frontend
        return { salt };
      } catch (error) {
        // UserService puede lanzar ConflictException, u otros errores de DB
        this.logger.error(
          `Error durante la búsqueda/creación de usuario o generación de salt para ${provider} y sub ${verifiedPayload.sub}: ${error.message}`,
          error.stack
        );
        if (error instanceof HttpException) {
          throw error; // Relanza HttpException (ej. ConflictException)
        }
        // Para otros errores no esperados (ej. fallo de conexión a BD)
        throw new HttpException(
          'Ocurrió un error al procesar la información del usuario o el salt.',
          HttpStatus.INTERNAL_SERVER_ERROR,
        );
      }
    }
  }