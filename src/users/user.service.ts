import { Injectable, Logger, ConflictException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
// Ajusta la ruta a tu entidad User.
import { User } from './entities/user.entity';

@Injectable()
export class UserService {
  private readonly logger = new Logger(UserService.name);

  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {}

  async findByProvider(provider: string, providerId: string): Promise<User | null> {
    this.logger.log(`Buscando usuario por proveedor: ${provider}, providerId: ${providerId}`);
    return this.userRepository.findOne({
      where: { authProvider: provider, authProviderId: providerId },
    });
  }

  async findByEmail(email?: string | null): Promise<User | null> {
    if (!email) {
      return null;
    }
    const normalizedEmail = email.toLowerCase();
    this.logger.log(`Buscando usuario por email: ${normalizedEmail}`);
    return this.userRepository.findOne({ where: { email: normalizedEmail } });
  }

  async findOrCreateByProviderDetails(
    provider: string,
    providerId: string,
    emailInput?: string | null, // Renombrado para claridad interna
    displayNameInput?: string | null,
    profileImageUrlInput?: string | null,
  ): Promise<User> {
    this.logger.log(`FindOrCreate para proveedor: ${provider}, providerId: ${providerId}, email: ${emailInput}`);

    let user = await this.findByProvider(provider, providerId);

    if (user) {
      this.logger.log(`Usuario encontrado directamente por proveedor: ${user.id}`);
      let needsSave = false;

      if (displayNameInput !== undefined && user.displayName !== displayNameInput) {
        user.displayName = displayNameInput;
        needsSave = true;
      }
      if (profileImageUrlInput !== undefined && user.profileImageUrl !== profileImageUrlInput) {
        // Como User.profileImageUrl es string?, convertimos null a undefined si es necesario
        user.profileImageUrl = profileImageUrlInput ?? undefined;
        needsSave = true;
      }
      if (emailInput && typeof emailInput === 'string' && user.email !== emailInput.toLowerCase()) {
        const normalizedNewEmail = emailInput.toLowerCase();
        const existingUserWithNewEmail = await this.findByEmail(normalizedNewEmail);
        if (existingUserWithNewEmail && existingUserWithNewEmail.id !== user.id) {
          this.logger.warn(`Intento de actualizar email a ${normalizedNewEmail} para usuario ${user.id}, pero ya está en uso por usuario ${existingUserWithNewEmail.id}.`);
        } else {
          user.email = normalizedNewEmail;
          needsSave = true;
        }
      }

      if (needsSave) {
        this.logger.log(`Actualizando detalles para usuario existente ${user.id}`);
        user = await this.userRepository.save(user);
      }
      return user;
    }

    const normalizedEmailInput = (typeof emailInput === 'string' && emailInput) ? emailInput.toLowerCase() : emailInput;

    if (normalizedEmailInput) { // Solo buscar por email si se proporcionó uno válido
      const existingUserByEmail = await this.findByEmail(normalizedEmailInput);
      if (existingUserByEmail) {
        if (existingUserByEmail.authProvider && existingUserByEmail.authProvider !== provider) {
          this.logger.error(
            `Conflicto: Email ${normalizedEmailInput} (usuario ${existingUserByEmail.id}) ya está asociado con el proveedor ${existingUserByEmail.authProvider}, ` +
            `pero se intenta enlazar con ${provider}.`,
          );
          throw new ConflictException(
            `El email ${normalizedEmailInput} ya está registrado con un proveedor de autenticación diferente.`,
          );
        }

        this.logger.log(`Usuario existente ${existingUserByEmail.id} encontrado por email ${normalizedEmailInput}. Enlazando con proveedor ${provider}.`);
        existingUserByEmail.authProvider = provider;
        existingUserByEmail.authProviderId = providerId;

        if (displayNameInput !== undefined && (existingUserByEmail.displayName === null || existingUserByEmail.displayName === undefined)) {
          existingUserByEmail.displayName = displayNameInput;
        }
        if (profileImageUrlInput !== undefined && (existingUserByEmail.profileImageUrl === null || existingUserByEmail.profileImageUrl === undefined)) {
          existingUserByEmail.profileImageUrl = profileImageUrlInput ?? undefined;
        }
        return this.userRepository.save(existingUserByEmail);
      }
    }

    this.logger.log(`Ningún usuario existente encontrado. Creando nuevo usuario para proveedor ${provider}, providerId: ${providerId}`);
    
    // Preparar el objeto para crear el nuevo usuario
    const newUserEntityData: Partial<User> = {
      authProvider: provider,
      authProviderId: providerId,
    };

    if (normalizedEmailInput !== undefined) { // undefined significa que no se pasó o fue una cadena vacía, null es un valor válido para email
      newUserEntityData.email = normalizedEmailInput;
    }
    if (displayNameInput !== undefined) {
      newUserEntityData.displayName = displayNameInput;
    }
    if (profileImageUrlInput !== undefined) {
      // Como User.profileImageUrl es string?, convertimos null a undefined si es necesario
      newUserEntityData.profileImageUrl = profileImageUrlInput ?? undefined;
    }
    
    const newUser = this.userRepository.create(newUserEntityData);
    return this.userRepository.save(newUser);
  }
}