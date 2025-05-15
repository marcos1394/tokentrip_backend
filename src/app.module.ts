// ./src/app.module.ts
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { UsersModule } from './users/user.module';
// Importa tus futuras entidades aquí a medida que las crees
// import { User } from './users/entities/user.entity'; // Ejemplo

@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: 'postgres', // Especifica que es PostgreSQL
      host: 'localhost', // O la IP si tu BD está en otro servidor
      port: 5432,      // Puerto por defecto de PostgreSQL
      username: 'postgres', // Usuario por defecto (o el que hayas creado)
      password: 'TestPass123', // ¡CAMBIA ESTO POR TU CONTRASEÑA REAL!
      database: 'tokentrip_db', // El nombre de la BD que creaste
      entities: [
        // __dirname + '/../**/*.entity{.ts,.js}', // Una forma de encontrar entidades
        // O mejor, para evitar problemas con rutas en producción/compilación:
        // User, // Ejemplo si tuvieras una entidad User
        // Asegúrate de importar las entidades arriba y listarlas aquí
      ],
      synchronize: true, // IMPORTANTE: true SOLO para desarrollo.
                         // Esto crea/actualiza automáticamente las tablas de la BD
                         // basándose en tus entidades. En producción, deberías
                         // usar migraciones (synchronize: false).
      autoLoadEntities: true, // Esto ayuda a TypeORM a encontrar tus entidades
                              // si están registradas en módulos de features.
    }),
    UsersModule,
    // Aquí irán otros módulos de tu aplicación (UsersModule, TripsModule, etc.)
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}