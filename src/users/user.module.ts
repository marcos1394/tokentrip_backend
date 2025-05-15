import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from './entities/user.entity';
import { SaltService } from './salt.service';
import { SaltController } from './salt.controller';
import { ProverService } from './prover.service';
import { HttpModule } from '@nestjs/axios';

@Module({
  imports: [
    TypeOrmModule.forFeature([User]), // Registra la entidad User
    HttpModule, // Necesario para el ProverService
  ],
  providers: [SaltService, ProverService],
  controllers: [SaltController],
})
export class UsersModule {}