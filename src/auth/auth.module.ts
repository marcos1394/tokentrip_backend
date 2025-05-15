import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule } from '@nestjs/config'; // Importa ConfigModule

// Componentes del módulo de autenticación
import { AuthController } from './auth.controller';
import { JwtVerificationService } from './jwt-verification.service';
import { SaltService } from './salt.service';

// Entidad User, necesaria para SaltService que inyecta su repositorio
// Ajusta la ruta según la ubicación de tu entidad User
import { User } from '../users/entities/user.entity';

// Configuración de proveedores OAuth que es usada por JwtVerificationService
// Esta configuración debe ser cargada, usualmente en AppModule o aquí.
import oauthProvidersConfig from '../config/oauth-providers.config';

// Importaremos UserModule porque AuthController depende de UserService,
// y UserService es parte de UserModule.
// DEBERÁS CREAR ESTE UserModule en el siguiente paso si aún no existe.
import { UsersModule } from '../users/user.module'; // Ajusta la ruta si es necesario

@Module({
  imports: [
    // 1. ConfigModule:
    // JwtVerificationService necesita acceder a la configuración de los proveedores OAuth.
    // Si ya has configurado ConfigModule.forRoot({ isGlobal: true, load: [...] }) en tu AppModule
    // y `oauthProvidersConfig` está en `load`, entonces esta importación aquí podría no ser estrictamente
    // necesaria, pero no hace daño y asegura que las configuraciones estén disponibles.
    // Si no es global, DEBES importarlo aquí o asegurar que `oauthProvidersConfig` se cargue.
    ConfigModule.forFeature(oauthProvidersConfig), // Carga específicamente la configuración de proveedores OAuth para este módulo.

    // 2. TypeOrmModule:
    // SaltService inyecta `Repository<User>`. Para que esto funcione,
    // TypeOrmModule.forFeature([User]) debe estar disponible en el scope de este módulo.
    // Si UserModule (que importamos abajo) ya exporta TypeOrmModule.forFeature([User]),
    // entonces esta línea podría ser redundante. Sin embargo, para claridad y asegurar
    // que SaltService (que está en AuthModule) tenga acceso directo, la incluimos.
    // Si UserModule ya se encarga de esto y lo exporta adecuadamente, puedes quitarla de aquí.
    TypeOrmModule.forFeature([User]),

    // 3. UserModule:
    // AuthController depende de UserService. La mejor práctica es que UserService
    // sea proveído y exportado por su propio UserModule.
    // Este AuthModule entonces importa UserModule para obtener acceso a UserService.
    UsersModule, // Asegúrate de que este módulo exista y exporte UserService.
  ],
  controllers: [
    // El controlador que maneja las rutas de autenticación.
    AuthController,
  ],
  providers: [
    // Los servicios que son específicos de la lógica de autenticación de este módulo.
    JwtVerificationService,
    SaltService,
    // Nota: UserService NO se lista aquí porque se espera que venga de UserModule.
  ],
  exports: [
    // Exportamos servicios si otros módulos necesitaran usarlos directamente.
    // Por ejemplo, si tuvieras un `AuthGuard` que use `JwtVerificationService`.
    JwtVerificationService,
    SaltService,
  ],
})
export class AuthModule {}