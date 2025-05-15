// EN: src/auth/zk-prover-client.service.ts
import { HttpService } from '@nestjs/axios';
import { Injectable, Logger, InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AxiosError } from 'axios';
import { firstValueFrom } from 'rxjs';

export interface ZkProofRequestPayload {
  jwt: string;
  extendedEphemeralPublicKey: string;
  maxEpoch: number;
  jwtRandomness: string;
  salt: string;
  keyClaimName: 'sub';
}

export interface ZkProofPoints {
  a: string[];
  b: string[][];
  c: string[];
}

export interface IssBase64Details {
  value: string;
  indexMod4: number;
}

export interface ZkProofResponse {
  proofPoints: ZkProofPoints;
  issBase64Details: IssBase64Details;
  headerBase64: string;
}

@Injectable()
export class ZkProverClientService {
  private readonly logger = new Logger(ZkProverClientService.name);
  private readonly zkProverUrl: string; // Declarada como readonly string

  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService,
  ) {
    // Obtenemos la URL y la validamos ANTES de asignarla a la propiedad readonly.
    const proverUrlFromConfig = this.configService.get<string>('ZK_PROVER_SERVICE_URL');

    if (!proverUrlFromConfig) {
      this.logger.error('ZK_PROVER_SERVICE_URL no está definida en la configuración del entorno. Este servicio no podrá funcionar.');
      // Lanzar un error aquí detendrá la inicialización de este servicio si la URL no está configurada.
      throw new Error('Configuración faltante: ZK_PROVER_SERVICE_URL no está definida.');
    }
    this.zkProverUrl = proverUrlFromConfig; // Asignación segura
    this.logger.log(`Servicio de pruebas ZK configurado para usar la URL: ${this.zkProverUrl}`);
  }

  async generateZkProof(payload: ZkProofRequestPayload): Promise<ZkProofResponse> {
    this.logger.log(`Enviando solicitud de prueba ZK a: ${this.zkProverUrl}`);
    // Considera no loguear el JWT completo en producción por seguridad y verbosidad.
    // this.logger.debug(`Payload para prueba ZK: ${JSON.stringify(payload)}`);

    try {
      const response = await firstValueFrom(
        this.httpService.post<ZkProofResponse>(this.zkProverUrl, payload, {
          headers: { 'Content-Type': 'application/json' },
          // Puedes añadir un timeout si es necesario
          // timeout: 30000, // 30 segundos
        }),
      );
      this.logger.log('Respuesta de prueba ZK recibida exitosamente.');
      return response.data;
    } catch (error) {
      const axiosError = error as AxiosError;
      this.logger.error(
        `Error llamando al servicio de pruebas ZK en ${this.zkProverUrl}: ${axiosError.message}`,
        axiosError.stack,
      );
      if (axiosError.response) {
        this.logger.error(
          `Respuesta de error del servicio de pruebas ZK: Status ${axiosError.response.status}, Data: ${JSON.stringify(axiosError.response.data)}`
        );
        throw new InternalServerErrorException(
          `Error del servicio de pruebas ZK: ${axiosError.response.status} - ${JSON.stringify(axiosError.response.data) || axiosError.message}`,
        );
      }
      throw new InternalServerErrorException('No se pudo conectar o recibir una respuesta válida del servicio de pruebas ZK.');
    }
  }
}