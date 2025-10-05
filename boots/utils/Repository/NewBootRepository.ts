import mongoose from "mongoose";
import { formatOutput, NewBootModel } from "../msc-model";
import moment from "moment";

interface INearbyFreightParams {
  from_code: string;
  to_code: string;
  date: string;
  type?: string;
}

interface ICreateBootParams {
  from?: string;
  to?: string;
  type: string;
  from_code?: string;
  to_code?: string;
  waiting_bot: boolean;
  created_at: Date;
  values?: Array<{
    category: string;
    value: string;
    currency: string;
    created_at: string;
  }>;
  value?: string;
  user_email_boot?: string;
  eta?: Date;
  etd?: Date;
  transit_time?: string;
  user_id: string;
  container_size?: string;
}

interface IFindOneParams {
  from_code: string;
  to_code: string;
  date: string;
  type: string;
  waiting_bot?: boolean;
  user_id?: string;
  container_size?;
}

interface IFreightSchedule {
  from: string;
  to: string;
  type: string;
  eta: string;
  etd: string;
}

interface IGroupedSchedule {
  from: string;
  to: string;
  type: string;
  schedules: string[]; // Array de strings para eta no formato DD/MM/YYYY
}

export class NewBootRepository {
  /**
   * Formata a data recebida no formato YYYY-MM-DD para início e fim do dia
   * Considera o timezone UTC para compatibilidade com as datas do MongoDB
   */
  private static formatDate(date: string): {
    startOfDay: Date;
    endOfDay: Date;
  } {
    if (!moment(date, "YYYY-MM-DD", true).isValid()) {
      throw new Error("Invalid date format. Expected YYYY-MM-DD");
    }

    // Configura o início do dia em UTC
    const startOfDay = moment(date).utc().startOf("day").toDate();

    // Configura o fim do dia em UTC
    const endOfDay = moment(date).utc().endOf("day").toDate();

    return { startOfDay, endOfDay };
  }
  private static formatResponse(
    doc: formatOutput | null
  ): Partial<formatOutput> | null {
    if (!doc) return null;

    return {
      from: doc.from,
      to: doc.to,
      type: doc.type,
      from_code: doc.from_code,
      to_code: doc.to_code,
      waiting_bot: doc.waiting_bot,
      created_at: doc.created_at,
      eta: doc.eta,
      etd: doc.etd,
      transit_time: doc.transit_time,
      values: doc.values,
      value: doc.value,
      user_email_boot: doc.user_email_boot,
      user_id: doc.user_id,
    };
  }

  /**
   * Formata uma data ISO para o formato DD/MM/YYYY
   * @param isoDate Data em formato ISO
   * @returns Data formatada em DD/MM/YYYY
   */
  private static formatDateBr(isoDate: string): string {
    return moment(isoDate).utc().startOf("day").format("DD/MM/YYYY");
  }

  /**
   * Agrupa schedules de frete por origem e destino, mantendo apenas as datas eta formatadas
   * @param schedules Array de schedules para agrupar
   * @returns Objeto agrupado com array de datas eta formatadas
   */
  public static groupFreightSchedules(schedules: any[]): IGroupedSchedule[] {
    try {
      // Criar um Map para agrupar por from-to
      const groupedMap = new Map<string, IGroupedSchedule>();

      schedules.forEach((schedule) => {
        const key = `${schedule.from}-${schedule.to}-${schedule.type}`;

        if (!groupedMap.has(key)) {
          groupedMap.set(key, {
            from: schedule.from,
            to: schedule.to,
            type: schedule.type,
            schedules: [],
          });
        }

        const group = groupedMap.get(key)!;
        const formattedDate = this.formatDateBr(schedule.etd);

        // Adicionar data formatada apenas se não existir
        if (!group.schedules.includes(formattedDate)) {
          group.schedules.push(formattedDate);
        }
      });

      // Ordenar as datas para cada grupo
      for (const group of groupedMap.values()) {
        group.schedules.sort(
          (a, b) =>
            moment(a, "DD/MM/YYYY").valueOf() -
            moment(b, "DD/MM/YYYY").valueOf()
        );
      }

      return Array.from(groupedMap.values());
    } catch (error) {
      console.error("Error in NewBootRepository.groupFreightSchedules:", error);
      throw error;
    }
  }

  /**
   * Busca registros próximos baseado no from_code, to_code e data, considerando
   * um intervalo de -5 a +30 dias a partir da data fornecida
   * @param params Parâmetros para busca de fretes próximos
   * @returns Array com os registros encontrados formatados
   */
  public static async findNearbyFreight({
    from_code,
    to_code,
    date,
    type = "msc",
  }: INearbyFreightParams): Promise<Partial<formatOutput>[]> {
    try {
      // Validar o formato da data
      if (!moment(date, "YYYY-MM-DD", true).isValid()) {
        throw new Error("Invalid date format. Expected YYYY-MM-DD");
      }

      // Calcular as datas limite
      const baseDate = moment(date).utc().startOf("day");
      const startDate = moment(baseDate).utc().subtract(5, "days").toDate();
      const endDate = moment(baseDate).utc().add(30, "days").toDate();

      const query = {
        from_code,
        to_code,
        type,
        etd: {
          $gte: startDate,
          $lte: endDate,
        },
        waiting_bot: { $ne: true },
      };

      // Buscar os registros
      const nearbyBoots = await NewBootModel.find(query)
        .select({
          type: 1,
          from: 1,
          to: 1,
          eta: 1,
          etd: 1,
        })
        .sort({ etd: 1 }); // Ordenar por data de eta em ordem crescente

      // Formatar e filtrar os resultados
      const formattedResults = nearbyBoots
        .map((boot) => this.formatResponse(boot))
        .filter((boot): boot is Partial<formatOutput> => boot !== null);

      return formattedResults;
    } catch (error) {
      console.error("Error in NewBootRepository.findNearbyFreight:", error);
      throw error;
    }
  }

  /**
   * Busca um boot pelo ID
   * @param bootId ID do boot a ser buscado
   * @returns O boot encontrado formatado ou null se não encontrar
   */
  public static async findById(
    bootId: string
  ): Promise<Partial<formatOutput> | null> {
    try {
      const boot = await NewBootModel.findOne({
        _id: new mongoose.Types.ObjectId(bootId),
      }).select({
        from: 1,
        to: 1,
        type: 1,
        from_code: 1,
        to_code: 1,
        waiting_bot: 1,
        created_at: 1,
        eta: 1,
        etd: 1,
        transit_time: 1,
        values: 1,
        value: 1,
        user_email_boot: 1,
        user_id: 1,
        _id: 1, // Incluímos o _id no retorno
      });

      if (!boot) {
        return null;
      }

      const formattedResponse = this.formatResponse(boot);

      if (!formattedResponse) {
        return null;
      }

      return {
        ...formattedResponse,
        _id: boot._id,
      };
    } catch (error) {
      // Se o erro for de formato inválido de ID
      if (error instanceof mongoose.Error.CastError) {
        return null;
      }

      console.error("Error in NewBootRepository.findById:", error);
      throw error;
    }
  }

  /**
   * Verifica se um boot existe pelo ID
   * @param bootId ID do boot a ser verificado
   * @returns true se existir, false caso contrário
   */
  public static async existsById(bootId: string): Promise<boolean> {
    try {
      const exists = await NewBootModel.exists({
        _id: new mongoose.Types.ObjectId(bootId),
      });

      return exists !== null;
    } catch (error) {
      // Se o erro for de formato inválido de ID, retorna false
      if (error instanceof mongoose.Error.CastError) {
        return false;
      }

      console.error("Error in NewBootRepository.existsById:", error);
      throw error;
    }
  }

  /**
   * Cria um novo registro de boot
   * @param params Parâmetros para criação do boot
   * @returns O boot criado formatado
   */
  public static async create(params: any): Promise<Partial<formatOutput>> {
    try {
      const newBoot = new NewBootModel({
        ...params,
        created_at: params.created_at || new Date(),
        waiting_bot:
          params.waiting_bot !== undefined ? params.waiting_bot : true,
        container_size: params.container_size || "",
      });

      const savedBoot = await newBoot.save();

      const formattedResponse = this.formatResponse(savedBoot);

      if (!formattedResponse) {
        throw new Error("Failed to format boot response after creation");
      }

      return {
        ...formattedResponse,
        _id: savedBoot._id, // Incluímos o _id no retorno para uso em operações subsequentes
      };
    } catch (error) {
      console.error("Error in NewBootRepository.create:", error);
      throw error;
    }
  }

  /**
   * Cria múltiplos registros de boot
   * @param paramsArray Array de parâmetros para criação dos boots
   * @returns Array com os boots criados formatados
   */
  public static async createMany(
    paramsArray: ICreateBootParams[]
  ): Promise<Partial<formatOutput>[]> {
    try {
      const boots = paramsArray.map((params) => ({
        ...params,
        created_at: params.created_at || new Date(),
        waiting_bot:
          params.waiting_bot !== undefined ? params.waiting_bot : true,
      }));

      const savedBoots = await NewBootModel.insertMany(boots);

      return savedBoots
        .map((boot) => this.formatResponse(boot))
        .filter((boot): boot is Partial<formatOutput> => boot !== null);
    } catch (error) {
      console.error("Error in NewBootRepository.createMany:", error);
      throw error;
    }
  }

  /**
   * Cria ou atualiza um boot baseado em critérios únicos
   * @param params Parâmetros para criação/atualização do boot
   * @param uniqueCriteria Critérios para identificar um registro único
   * @returns O boot criado ou atualizado
   */
  public static async createOrUpdate(
    params: ICreateBootParams,
    uniqueCriteria: {
      from_code: string;
      to_code: string;
      type: string;
      eta?: Date;
    }
  ): Promise<Partial<formatOutput>> {
    try {
      const updatedBoot = await NewBootModel.findOneAndUpdate(
        uniqueCriteria,
        {
          ...params,
          created_at: params.created_at || new Date(),
          waiting_bot:
            params.waiting_bot !== undefined ? params.waiting_bot : true,
        },
        {
          new: true, // Retorna o documento atualizado
          upsert: true, // Cria se não existir
          runValidators: true, // Executa validadores do schema
        }
      );

      const formattedResponse = this.formatResponse(updatedBoot);

      if (!formattedResponse) {
        throw new Error("Failed to format boot response after creation/update");
      }

      return {
        ...formattedResponse,
        _id: updatedBoot._id,
      };
    } catch (error) {
      console.error("Error in NewBootRepository.createOrUpdate:", error);
      throw error;
    }
  }

  public static async findOne({
    from_code,
    to_code,
    date,
    type = "msc", // Valor padrão para type
    user_id,
    container_size,
  }: IFindOneParams): Promise<Partial<formatOutput> | null> {
    try {
      const { startOfDay, endOfDay } = this.formatDate(date);

      // Query com log para debug
      let query = {
        from_code,
        to_code,
        type,
        etd: {
          $gte: startOfDay,
          $lte: endOfDay,
        },
      };

      if (user_id) {
        query = {
          ...query,
          ...{
            user_id,
          },
        };
      }

      if (container_size) {
        query = {
          ...query,
          ...{
            container_size,
          },
        };
      }

      const existingBoot = await NewBootModel.findOne(query).select({
        from: 1,
        to: 1,
        type: 1,
        from_code: 1,
        to_code: 1,
        waiting_bot: 1,
        created_at: 1,
        eta: 1,
        etd: 1,
        transit_time: 1,
        values: 1,
        value: 1,
        user_email_boot: 1,
        user_id: 1,
        _id: 0,
      });

      console.log("Query result:", existingBoot ? "Found" : "Not found");

      return this.formatResponse(existingBoot);
    } catch (error) {
      console.error("Error in NewBootRepository.findOne:", error);
      throw error;
    }
  }

  /**
   * Deleta um boot específico por ID
   * @param bootId ID do boot a ser deletado
   * @returns true se deletado com sucesso, false se não encontrado
   */
  public static async deleteOne(bootId: string): Promise<boolean> {
    try {
      const result = await NewBootModel.deleteOne({
        _id: new mongoose.Types.ObjectId(bootId),
      });

      return result.deletedCount > 0;
    } catch (error) {
      console.error("Error in NewBootRepository.deleteOne:", error);
      throw error;
    }
  }

  /**
   * Deleta um boot pendente específico por critérios
   * @param params Parâmetros de busca do boot
   * @returns true se deletado com sucesso, false se não encontrado
   */
  public static async deletePendingBoot({
    from_code,
    to_code,
    date,
    type,
  }: IFindOneParams): Promise<boolean> {
    try {
      const { startOfDay, endOfDay } = this.formatDate(date);

      const result = await NewBootModel.deleteOne({
        from_code,
        to_code,
        type,
        waiting_bot: true,
        eta: {
          $gte: startOfDay,
          $lte: endOfDay,
        },
      });

      return result.deletedCount > 0;
    } catch (error) {
      console.error("Error in NewBootRepository.deletePendingBoot:", error);
      throw error;
    }
  }

  /**
   * Deleta múltiplos boots pendentes baseado em critérios
   * @param criteria Critérios opcionais para filtrar quais boots deletar
   * @returns Número de boots deletados
   */
  public static async deleteManyPendingBoots(
    criteria: {
      from_code?: string;
      to_code?: string;
      user_id?: string;
      beforeDate?: Date;
    } = {}
  ): Promise<number> {
    try {
      const deleteQuery: any = {
        waiting_bot: true,
        ...criteria,
      };

      // Se tiver data, adiciona critério de data
      if (criteria.beforeDate) {
        deleteQuery.eta = { $lte: criteria.beforeDate };
      }

      const result = await NewBootModel.deleteMany(deleteQuery);

      return result.deletedCount;
    } catch (error) {
      console.error(
        "Error in NewBootRepository.deleteManyPendingBoots:",
        error
      );
      throw error;
    }
  }

  // Método adicional para buscar registros pendentes
  public static async findPendingBoots(): Promise<Partial<formatOutput>[]> {
    try {
      const pendingBoots = await NewBootModel.find({
        waiting_bot: true,
      }).select({
        from: 1,
        to: 1,
        type: 1,
        from_code: 1,
        to_code: 1,
        waiting_bot: 1,
        created_at: 1,
        eta: 1,
        etd: 1,
        transit_time: 1,
        values: 1,
        value: 1,
        user_email_boot: 1,
        user_id: 1,
        _id: 0,
      });

      return pendingBoots
        .map((boot) => this.formatResponse(boot))
        .filter((boot): boot is Partial<formatOutput> => boot !== null);
    } catch (error) {
      console.error("Error in NewBootRepository.findPendingBoots:", error);
      throw error;
    }
  }

  // Método para atualizar o status waiting_bot
  public static async updateWaitingBotStatus(
    bootId: string,
    waiting_bot: boolean
  ): Promise<boolean> {
    try {
      const result = await NewBootModel.updateOne(
        { _id: new mongoose.Types.ObjectId(bootId) },
        { $set: { waiting_bot } }
      );

      return result.modifiedCount > 0;
    } catch (error) {
      console.error(
        "Error in NewBootRepository.updateWaitingBotStatus:",
        error
      );
      throw error;
    }
  }

  /**
   * Deleta boots pendentes antigos (mais de X dias)
   * @param daysOld Número de dias para considerar um boot como antigo
   * @returns Número de boots deletados
   */
  public static async deleteOldPendingBoots(
    daysOld: number = 30
  ): Promise<number> {
    try {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - daysOld);

      const result = await NewBootModel.deleteMany({
        waiting_bot: true,
        created_at: { $lt: cutoffDate },
      });

      return result.deletedCount;
    } catch (error) {
      console.error("Error in NewBootRepository.deleteOldPendingBoots:", error);
      throw error;
    }
  }
}
