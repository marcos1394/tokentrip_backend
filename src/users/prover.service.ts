import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';

@Injectable()
export class ProverService {
  private readonly proverUrl = 'http://localhost:8080/v1'; // Ajusta la URL según tu configuración

  constructor(private httpService: HttpService) {}

  /**
   * Genera una prueba ZK enviando un payload al servicio prover.
   * @param payload - Datos necesarios para generar la prueba ZK.
   * @returns La respuesta del prover con la prueba generada.
   * @throws Error si falla la solicitud al prover.
   */
  async generateZkProof(payload: any): Promise<any> {
    try {
      const response = await firstValueFrom(
        this.httpService.post(this.proverUrl, payload, {
          headers: { 'Content-Type': 'application/json' },
        }),
      );
      return response.data;
    } catch (error) {
      throw new Error(`Error al generar la prueba ZK: ${error.message}`);
    }
  }
}