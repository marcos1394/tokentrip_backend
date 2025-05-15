import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as crypto from 'crypto';

// Ajusta la ruta a tu entidad User.
// Si tu entidad User está en 'src/user/entities/user.entity.ts':
import { User } from '../users/entities/user.entity';
// Si está en otro lugar, por ejemplo 'src/database/entities/user.entity.ts',
// la importación sería: import { User } from '../../database/entities/user.entity';
// O si la entidad User está en 'src/user/user.entity.ts':
// import { User } from '../user/user.entity';


@Injectable()
export class SaltService {
  private readonly logger = new Logger(SaltService.name);

  constructor(
    // Inyecta el repositorio de User para poder guardar el salt si se genera uno nuevo.
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {}

  /**
   * Obtiene el salt existente de un usuario o genera, guarda y devuelve uno nuevo si no existe.
   * Este método asume que el objeto 'user' proporcionado es una instancia válida y gestionada por TypeORM.
   *
   * @param user El objeto User para el cual se necesita el salt.
   * @returns Una promesa que resuelve al salt (string) del usuario.
   */
  async getOrCreateSalt(user: User): Promise<string> {
    // Verifica si el usuario ya tiene un salt.
    if (user.salt) {
      this.logger.log(`Salt existente encontrado para el usuario ${user.id}`);
      return user.salt;
    }

    // Si no tiene salt, genera uno nuevo.
    this.logger.log(`Generando nuevo salt para el usuario ${user.id}`);
    const salt = crypto.randomBytes(16).toString('base64');

    // Asigna el nuevo salt al usuario.
    user.salt = salt;

    try {
      // Guarda la entidad User actualizada (con el nuevo salt) en la base de datos.
      await this.userRepository.save(user);
      this.logger.log(`Nuevo salt guardado exitosamente para el usuario ${user.id}`);
      return salt;
    } catch (error) {
      this.logger.error(`Error al guardar el nuevo salt para el usuario ${user.id}: ${error.message}`, error.stack);
      // Puedes decidir si relanzar el error o manejarlo de otra forma.
      // Por ahora, lo relanzamos para que el llamador esté al tanto.
      throw error;
    }
  }
}