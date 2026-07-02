import { Injectable, Logger } from '@nestjs/common';
import { IUseCase } from '@common/interfaces';
import { GeoSearchService } from '../domain/services/geo-search.service';
import { estimateArrivalSeconds } from '@common/utils';
import { SearchNearbyDriversDto, NearbyDriversListResponseDto } from '../dto';

@Injectable()
export class SearchNearbyDriversUseCase implements IUseCase<SearchNearbyDriversDto, NearbyDriversListResponseDto> {
  private readonly logger = new Logger(SearchNearbyDriversUseCase.name);

  constructor(private readonly geoSearchService: GeoSearchService) {}

  async execute(input: SearchNearbyDriversDto): Promise<NearbyDriversListResponseDto> {
    const drivers = await this.geoSearchService.searchNearbyAvailableDrivers({
      pickup: { latitude: input.latitude, longitude: input.longitude },
      radiusKm: input.radiusKm,
      maxResults: input.limit || 10,
      vehicleType: input.vehicleType,
    });

    this.logger.debug(
      `Nearby search: ${drivers.length} drivers found within ${input.radiusKm}km`,
    );

    return {
      drivers: drivers.map((d) => ({
        id: d.driverId,
        distanceKm: Math.round(d.distanceKm * 1000) / 1000,
        latitude: d.latitude,
        longitude: d.longitude,
        estimatedArrivalSeconds: estimateArrivalSeconds(d.distanceKm),
      })),
      searchRadius: input.radiusKm,
      totalFound: drivers.length,
    };
  }
}
