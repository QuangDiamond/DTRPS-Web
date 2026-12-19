import { clientRequest } from './http';

// Kế hoạch và sở thích du lịch
export type TravelPace = 'RELAXED' | 'BALANCED' | 'PACKED';

export type PlanStatus = 'DRAFT' | 'PLANNED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';

export type TripTransport = 'walk' | 'car' | 'motorbike';

export type DiningStyle =
  'VEGETARIAN' | 'LOCAL' | 'INTERNATIONAL' | 'SEAFOOD' | 'BUFFET' | 'FAST_FOOD' | 'PASTRIES';

export interface TripRecommendationOptions {
  provinceCodes: string[];
  transports?: TripTransport[];
  transport?: TripTransport | 'bus' | 'train' | 'plane' | null;
  dining?: 'ANY' | DiningStyle | null;
  diningStyles?: DiningStyle[] | null;
  lodgingCodes: string[];
  priority: 'DEFAULT' | 'PLACE' | 'BUDGET';
}

export interface CreateTravelPlanInput {
  recommendationOptions?: TripRecommendationOptions;
  title: string;
  destination: string;

  /** Ngày theo định dạng yyyy-MM-dd. */
  startDate: string;
  endDate: string;

  budget: number | null;
  currency: string;
  groupSize: number;
  description: string | null;
  categoryCodes: string[];
  interestCodes?: string[];

  /** Mã đáp án cho các câu hỏi cá nhân hóa chuyến đi. */
  experiencePreferences?: string[];

  travelPace: TravelPace;
}

export type UpdateTravelPlanInput = CreateTravelPlanInput;

export interface TravelPlanResponse extends CreateTravelPlanInput {
  planId: number;
  userId: number;
  interestCodes: string[];
  experiencePreferences: string[];
  status: PlanStatus;
  allowedNextStatuses: PlanStatus[];
  createdAt: string;
  updatedAt: string;

  /** Chi phí dự kiến của lịch trình ACTIVE. */
  estimatedCost: number | null;

  /** Tối đa 5 ảnh bìa theo thứ tự ưu tiên. */
  coverImageUrls: string[];
}

// ==========================================================
// ĐỊA ĐIỂM VÀ GỢI Ý AI
// ==========================================================

export interface TripPlace {
  transportSuggestion?: 'CAR' | 'MOTORBIKE' | 'BOTH' | null;
  categoryGroup?: string | null;
  placeId: number;
  name: string;
  address: string | null;
  province: string | null;
  categoryCode: string | null;
  categoryName: string | null;
  imageUrl: string | null;
  estimatedCost: number | null;
  currency: string | null;
  latitude: number | null;
  longitude: number | null;
  selected: boolean;
  source: string;

  aiRank?: number;
  aiScore?: number;
  aiBreakdown?: AiScoreBreakdown;
  aiMatchPercent?: number;
  aiMatchLabel?: string;
  aiReasons?: string[];
  aiCautions?: string[];
}

export interface AiScoreBreakdown {
  ratingScore?: number | null;
  semanticScore: number | null;
  categoryScore: number;
  budgetScore: number;
}

export interface AiRecommendedPlace {
  province?: string | null;
  categoryGroup?: string | null;
  rank: number;
  placeId: number;
  name: string;
  address: string | null;
  categoryCode: string | null;
  categoryCodes: string[];
  imageUrl: string | null;
  priceType: string | null;
  referencePrice: number | null;
  latitude: number | null;
  longitude: number | null;
  score: number;
  breakdown: AiScoreBreakdown;

  /** Độ phù hợp từ 0 đến 100. */
  matchPercent?: number;

  matchLabel?: string;
  reasons?: string[];
  cautions?: string[];
}

export interface AiRecommendationResponse {
  planId: number;
  needed: number;
  available: number;
  degraded: boolean;
  items: AiRecommendedPlace[];
  warnings: string[];
}

export function toAiTripPlace(
  place: AiRecommendedPlace,
  destination: string,
): TripPlace {
  return {
    placeId: place.placeId,
    name: place.name,
    address: place.address,
    province: place.province ?? destination,
    categoryGroup: place.categoryGroup,
    categoryCode: place.categoryCode,
    categoryName: place.categoryCode,
    imageUrl: place.imageUrl,
    estimatedCost: place.referencePrice,
    currency: 'VND',
    latitude: place.latitude,
    longitude: place.longitude,
    selected: false,
    source: 'AI',
    aiRank: place.rank,
    aiScore: place.score,
    aiBreakdown: place.breakdown,
    aiMatchPercent: place.matchPercent ?? Math.round(place.score * 100),
    aiMatchLabel: place.matchLabel,
    aiReasons: place.reasons ?? [],
    aiCautions: place.cautions ?? [],
  };
}

export interface SelectedPlacesResponse {
  planId: number;
  count: number;
  places: TripPlace[];
}

// ==========================================================
// TẠO LỊCH TRÌNH
// ==========================================================

export interface GenerateItineraryInput {
  title?: string;
  notes?: string;

  originLatitude?: number;
  originLongitude?: number;
}

export interface ItineraryDay {
  dayId: number;
  dayNumber: number;
  visitDate: string;
  title: string;
  notes: string | null;
}

export interface GeneratedItinerary {
  itineraryId: number;
  planId: number;
  title: string;
  versionNumber: number;
  status: string;
  currency: string;
  startDate: string;
  endDate: string;
  days: ItineraryDay[];

  /** Cảnh báo do backend trả về khi tạo hoặc lấy lịch trình. */
  warnings?: string[];
}

// ==========================================================
// THỐNG KÊ DI CHUYỂN TRONG NGÀY
// ==========================================================

export interface ItineraryTravelSummary {
  /** Số hoạt động đã được xếp giờ. */
  scheduledCount: number;

  /** Số hoạt động chưa được xếp giờ. */
  unscheduledCount: number;

  /** Tổng số chặng di chuyển trong ngày. */
  legCount: number;

  /** Số chặng đã biết thời gian di chuyển. */
  knownLegCount: number;

  /** Số chặng chưa xác định được thời gian di chuyển. */
  unknownLegCount: number;

  /** Số chặng dài hơn 60 phút. */
  longTravelCount: number;

  /** Tổng số phút của các chặng đã biết thời gian. */
  knownTravelMinutes: number;

  /** null khi còn chặng chưa biết thời gian. */
  totalTravelMinutes: number | null;

  /** null khi chưa có chặng hoặc còn thiếu khoảng cách. */
  totalTravelDistanceMeters: number | null;
}

// ==========================================================
// CẢNH BÁO DI CHUYỂN GIỮA CÁC KHU VỰC XA NHAU
// ==========================================================

export interface ItineraryAreaWarning {
  /** Nội dung cảnh báo. */
  message: string;

  /** Số thứ tự ngày trong chuyến đi, bắt đầu từ 1. */
  dayNumbers: number[];
}

// ==========================================================
// THÔNG TIN HOẠT ĐỘNG TRONG LỊCH TRÌNH
// ==========================================================

export interface ItineraryActivity {
  itemId: number;
  itemOrder: number;

  placeId: number;
  placeName: string;
  placeAddress: string | null;
  imageUrl?: string | null;

  /** Tọa độ địa điểm tham quan. */
  latitude: number | null;
  longitude: number | null;

  /** Khung giờ tham quan. */
  startTime: string | null;
  endTime: string | null;

  estimatedCost: number | null;

  transportModeId: number | null;
  transportModeName: string | null;

  /** Thời gian di chuyển từ địa điểm trước đó. */
  travelTimeMinutes: number | null;

  /** Khoảng cách di chuyển tính bằng mét. */
  travelDistanceMeters?: number | null;

  /** Ghi chú gốc, có thể chứa cả cảnh báo hệ thống. */
  notes: string | null;

  status: string;

  /** Hoạt động đã có khung giờ hay chưa. */
  hasTimeSlot: boolean;

  /** Danh sách cảnh báo riêng của hoạt động. */
  warnings: string[];

  /** Ghi chú của người dùng sau khi tách cảnh báo. */
  personalNotes: string | null;
}

// ==========================================================
// THÔNG TIN TỔNG QUAN TỪNG NGÀY
// ==========================================================

export interface ItineraryOverviewDay extends ItineraryDay {
  estimatedCost: number;

  activities: ItineraryActivity[];

  /** Danh sách cảnh báo chung của ngày. */
  warnings: string[];

  /** Ngày này có cảnh báo hay không. */
  hasWarnings: boolean;

  /** Thống kê thời gian và khoảng cách di chuyển. */
  travelSummary: ItineraryTravelSummary;
}

// ==========================================================
// THÔNG TIN TỔNG QUAN TOÀN BỘ LỊCH TRÌNH
// ==========================================================

export interface ItineraryOverview {
  itineraryId: number;
  planId: number;
  planTitle: string;
  destination: string;

  itineraryTitle: string;
  versionNumber: number;
  generationSource: string;
  status: string;

  currency: string;
  itineraryNotes: string | null;

  startDate: string;
  endDate: string;

  budget: number | null;
  totalEstimatedCost: number;

  days: ItineraryOverviewDay[];

  /** Số ngày có ít nhất một cảnh báo chung hoặc cảnh báo hoạt động. */
  warningDayCount: number;

  /** Cảnh báo di chuyển lặp lại giữa các khu vực xa nhau. */
  areaWarnings: ItineraryAreaWarning[];
}

// ==========================================================
// QUẢN LÝ HOẠT ĐỘNG THEO NGÀY
// ==========================================================

export interface ItineraryItem {
  itemId: number;
  dayId: number;
  itemOrder: number;

  placeId: number;
  placeName: string;

  startTime: string | null;
  endTime: string | null;

  estimatedCost: number | null;

  transportModeId: number | null;
  transportModeName: string | null;

  travelTimeMinutes: number | null;

  notes: string | null;
  status: string;
}

export interface CreateItineraryItemInput {
  placeId: number;

  startTime?: string | null;
  endTime?: string | null;

  estimatedCost?: number | null;
  transportModeId?: number | null;
  travelTimeMinutes?: number | null;

  notes?: string | null;
}

export interface UpdateItineraryItemInput {
  placeId?: number | null;

  startTime?: string | null;
  endTime?: string | null;

  estimatedCost?: number | null;
  transportModeId?: number | null;
  travelTimeMinutes?: number | null;

  notes?: string | null;
  status?: string | null;
}

// ==========================================================
// TRIP PROGRESS — TIẾN ĐỘ CHUYẾN ĐI
// ==========================================================

export type TripExecutionStatus =
  | 'NOT_STARTED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'CANCELLED';

export type TripActivityStatus =
  | 'PENDING'
  | 'COMPLETED'
  | 'SKIPPED';

export type GoongVehicle =
  | 'car'
  | 'bike'
  | 'taxi'
  | 'truck'
  | 'hd';

export interface TripActivityProgress {
  activityProgressId: number | null;
  itemId: number;
  itemOrder: number;

  placeId: number;
  placeName: string;

  status: TripActivityStatus;
  completedAt: string | null;
  notes: string | null;
}

export interface TripDayProgress {
  dayProgressId: number | null;
  dayId: number;
  dayNumber: number;
  visitDate: string;
  title: string;

  status: TripExecutionStatus;
  startedAt: string | null;
  completedAt: string | null;

  activities: TripActivityProgress[];
}

export interface TripProgressResponse {
  progressId: number | null;
  planId: number;
  itineraryId: number;

  status: TripExecutionStatus;
  startedAt: string | null;
  completedAt: string | null;

  days: TripDayProgress[];
}

// ==========================================================
// GOONG MAPS — CHỈ ĐƯỜNG
// ==========================================================

export interface GoongRoute {
  distanceMeters: number;
  durationSeconds: number;
  distanceText: string | null;
  durationText: string | null;

  /** Chuỗi polyline được giải mã khi vẽ tuyến đường trên bản đồ. */
  polyline: string;

  steps?: GoongRouteStep[];
  alternatives?: GoongRoute[];
}

export interface GoongRouteStep {
  instruction: string;
  maneuver: string | null;
  distanceMeters: number;
  durationSeconds: number;
  distanceText: string | null;

  startLatitude: number;
  startLongitude: number;
  endLatitude: number;
  endLongitude: number;
}

export interface NextTripRoute {
  planId: number;
  itineraryId: number;
  dayId: number;
  dayNumber: number;
  itemId: number;
  itemOrder: number;

  placeId: number;
  placeName: string;
  placeAddress: string | null;

  destinationLatitude: number;
  destinationLongitude: number;

  vehicle: GoongVehicle;
  route: GoongRoute;

  /** Khoảng cách đường chim bay từ vị trí GPS đến điểm tiếp theo. */
  straightLineMeters?: number;

  arrived?: boolean;
  lowAccuracy?: boolean;
}

// ==========================================================
// TRIP FEEDBACK — ĐÁNH GIÁ CHUYẾN ĐI
// ==========================================================

export interface TripFeedbackResponse {
  feedbackId: number;
  planId: number;
  rating: number;
  comment: string | null;
  createdAt: string;
}

export interface CreateTripFeedbackInput {
  rating: number;
  comment?: string | null;
}

// ==========================================================
// ĐƯỜNG DẪN API
// ==========================================================

const progressPath = (planId: number) =>
  `/travel-plans/${planId}/trip-progress`;

const planPath = (planId: number) =>
  `/travel-plans/${planId}`;

const dayItemsPath = (dayId: number) =>
  `/itinerary-days/${dayId}/items`;

const feedbackPath = (planId: number) =>
  `${planPath(planId)}/feedback`;

// Địa điểm của đối tác đã xác minh
export interface PartnerPlace {
  placeId: number;
  name: string;
  categoryCode: string | null;
  categoryName: string | null;
  address: string | null;

  latitude: number | null;
  longitude: number | null;

  coverUrl: string | null;
  rating: number | null;
  reviewCount: number;
  businessName: string;
  verified: boolean;
}

// ==========================================================
// TRIP FLOW API
// ==========================================================

export const tripFlowApi = {
  // ========================================================
  // 1. TRAVEL PLAN
  // ========================================================

  createPlan: (input: CreateTravelPlanInput) =>
    clientRequest<TravelPlanResponse>('/travel-plans', {
      method: 'POST',
      body: input,
    }),

  plans: () =>
    clientRequest<TravelPlanResponse[]>('/travel-plans'),

  plan: (planId: number) =>
    clientRequest<TravelPlanResponse>(planPath(planId)),

  // ========================================================
  // 2. AI RECOMMENDATION
  // ========================================================

  recommendedPlaces: (planId: number) =>
    clientRequest<AiRecommendationResponse>(
      `${planPath(planId)}/recommended-places`,
      {
        timeoutMs: 60_000,
      },
    ),

  partnerPlaces: (planId: number) =>
    clientRequest<PartnerPlace[]>(
      `${planPath(planId)}/partner-places`,
    ),

  // ========================================================
  // 3. UPDATE / DELETE / STATUS
  // ========================================================

  updatePlan: (
    planId: number,
    input: UpdateTravelPlanInput,
  ) =>
    clientRequest<TravelPlanResponse>(
      planPath(planId),
      {
        method: 'PUT',
        body: input,
      },
    ),

  deletePlan: (planId: number) =>
    clientRequest<void>(
      planPath(planId),
      {
        method: 'DELETE',
      },
    ),

  changeStatus: (
    planId: number,
    status: PlanStatus,
  ) =>
    clientRequest<TravelPlanResponse>(
      `${planPath(planId)}/status`,
      {
        method: 'PATCH',
        body: { status },
      },
    ),

  // ========================================================
  // 4. PLACES
  // ========================================================

  candidatePlaces: (planId: number) =>
    clientRequest<TripPlace[]>(
      `${planPath(planId)}/candidate-places`,
    ),

  selectedPlaces: (planId: number) =>
    clientRequest<SelectedPlacesResponse>(
      `${planPath(planId)}/places`,
    ),

  addPlace: (
    planId: number,
    placeId: number,
  ) =>
    clientRequest<TripPlace>(
      `${planPath(planId)}/places`,
      {
        method: 'POST',
        body: { placeId },
      },
    ),

  removePlace: (
    planId: number,
    placeId: number,
  ) =>
    clientRequest<void>(
      `${planPath(planId)}/places/${placeId}`,
      {
        method: 'DELETE',
      },
    ),

  // ========================================================
  // 5. GENERATE ITINERARY
  // ========================================================

  generate: (
    planId: number,
    input: GenerateItineraryInput = {},
  ) =>
    clientRequest<GeneratedItinerary>(
      `${planPath(planId)}/itineraries`,
      {
        method: 'POST',
        body: input,
        timeoutMs: 60_000,
      },
    ),

  activeItinerary: (planId: number) =>
    clientRequest<GeneratedItinerary>(
      `${planPath(planId)}/itineraries/active`,
    ),

  // ========================================================
  // 6. ITINERARY OVERVIEW
  // ========================================================

  // Lấy lịch trình ACTIVE bao gồm cảnh báo và thống kê
  overview: (planId: number) =>
    clientRequest<ItineraryOverview>(
      `${planPath(planId)}/itineraries/active/overview`,
    ),

  // Lấy một phiên bản lịch trình cụ thể
  overviewById: (
    planId: number,
    itineraryId: number,
  ) =>
    clientRequest<ItineraryOverview>(
      `${planPath(planId)}/itineraries/${itineraryId}/overview`,
    ),

  // ========================================================
  // 7. TRIP PROGRESS
  // ========================================================

  tripProgress: (planId: number) =>
    clientRequest<TripProgressResponse>(
      progressPath(planId),
    ),

  startTripDay: (
    planId: number,
    dayNumber: number,
  ) =>
    clientRequest<TripProgressResponse>(
      `${progressPath(planId)}/days/${dayNumber}/start`,
      {
        method: 'POST',
      },
    ),

  updateTripActivity: (
    planId: number,
    dayNumber: number,
    itemId: number,
    status: 'COMPLETED' | 'SKIPPED',
    notes: string | null = null,
  ) =>
    clientRequest<TripProgressResponse>(
      `${progressPath(planId)}/days/${dayNumber}/activities/${itemId}`,
      {
        method: 'PATCH',
        body: {
          status,
          notes,
        },
      },
    ),

  completeTripDay: (
    planId: number,
    dayNumber: number,
  ) =>
    clientRequest<TripProgressResponse>(
      `${progressPath(planId)}/days/${dayNumber}/complete`,
      {
        method: 'POST',
      },
    ),

  // ========================================================
  // 8. GPS + GOONG MAPS NAVIGATION
  // ========================================================

  nextTripRoute: (
    planId: number,
    dayNumber: number,
    latitude: number,
    longitude: number,
    vehicle: GoongVehicle = 'car',
    accuracy?: number,
  ) => {
    const query = new URLSearchParams({
      fromLat: String(latitude),
      fromLng: String(longitude),
      vehicle,
    });

    // Sai số GPS tính bằng mét
    if (
      typeof accuracy === 'number' &&
      Number.isFinite(accuracy)
    ) {
      query.set(
        'accuracy',
        String(Math.round(accuracy)),
      );
    }

    return clientRequest<NextTripRoute>(
      `${planPath(planId)}/navigation/days/${dayNumber}/next-route?${query.toString()}`,
      {
        timeoutMs: 25_000,
      },
    );
  },

  // ========================================================
  // 9. ITINERARY ITEM CRUD
  // ========================================================

  dayItems: (dayId: number) =>
    clientRequest<ItineraryItem[]>(
      dayItemsPath(dayId),
    ),

  addItem: (
    dayId: number,
    input: CreateItineraryItemInput,
  ) =>
    clientRequest<ItineraryItem>(
      dayItemsPath(dayId),
      {
        method: 'POST',
        body: input,
      },
    ),

  updateItem: (
    dayId: number,
    itemId: number,
    input: UpdateItineraryItemInput,
  ) =>
    clientRequest<ItineraryItem>(
      `${dayItemsPath(dayId)}/${itemId}`,
      {
        method: 'PUT',
        body: input,
      },
    ),

  removeItem: (
    dayId: number,
    itemId: number,
  ) =>
    clientRequest<void>(
      `${dayItemsPath(dayId)}/${itemId}`,
      {
        method: 'DELETE',
      },
    ),

  reorderItems: (
    dayId: number,
    itemIds: number[],
  ) =>
    clientRequest<ItineraryItem[]>(
      `${dayItemsPath(dayId)}/order`,
      {
        method: 'PUT',
        body: { itemIds },
      },
    ),

  // ========================================================
  // 10. TRIP FEEDBACK
  // ========================================================

  /** API trả 404 nếu khách chưa đánh giá chuyến đi. */
  feedback: (planId: number) =>
    clientRequest<TripFeedbackResponse>(
      feedbackPath(planId),
    ),

  createFeedback: (
    planId: number,
    input: CreateTripFeedbackInput,
  ) =>
    clientRequest<TripFeedbackResponse>(
      feedbackPath(planId),
      {
        method: 'POST',
        body: input,
      },
    ),
};