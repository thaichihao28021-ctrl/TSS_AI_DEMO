import {
  BadRequestException,
  HttpException,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';

import { ConfigService } from '@nestjs/config';

import OpenAI from 'openai';
import axios from 'axios';

interface FptTtsResponse {
  async?: string;
  error: number;
  message: string;
  request_id?: string;
}

//////////////////////////////////////////////////////////////////////////////////////////////////////
// type TtsVoice =
//   | 'alloy'
//   | 'ash'
//   | 'ballad'
//   | 'coral'
//   | 'echo'
//   | 'fable'
//   | 'nova'
//   | 'onyx'
//   | 'sage'
//   | 'shimmer';

@Injectable()
export class TtsService {
  private readonly fptApiUrl = 'https://api.fpt.ai/hmi/tts/v5';
  private readonly allowedVoices = [
    'banmai',
    'lannhi',
    'leminh',
    'myan',
    'thuminh',
    'giahuy',
    'linhsan',
  ];
  private readonly allowedSpeeds = ['-3', '-2', '-1', '0', '+1', '+2', '+3'];

  constructor(private readonly configService: ConfigService) {}


  // private readonly openai: OpenAI;

  // constructor() {
  //   if (!process.env.OPENAI_API_KEY) {
  //     throw new InternalServerErrorException(
  //       'Thiếu OPENAI_API_KEY trong file .env',
  //     );
  //   }

  //   this.openai = new OpenAI({
  //     apiKey: process.env.OPENAI_API_KEY,
  //   });
  // }

//   async generateSpeech(text: string, voice: TtsVoice = 'alloy'): Promise<Buffer> {
//     if (!text || text.trim().length === 0) {
//       throw new BadRequestException('Vui lòng nhập nội dung văn bản');
//     }

//     if (text.length > 4000) {
//       throw new BadRequestException(
//         'Văn bản quá dài. Vui lòng nhập dưới 4000 ký tự.',
//       );
//     }

//     try {
//       const cleanText = this.normalizeTravelText(text);

//       const response = await this.openai.audio.speech.create({
//         model: 'gpt-4o-mini-tts',
//         voice: voice,
//         input: cleanText,
//         response_format: 'mp3',
//       });

//       const arrayBuffer = await response.arrayBuffer();

//       return Buffer.from(arrayBuffer);
//     } catch (error: any) {
//       console.error('Lỗi tạo âm thanh chi tiết:', {
//         message: error?.message,
//         status: error?.status,
//         code: error?.code,
//         type: error?.type,
//       });

//       throw new InternalServerErrorException(
//         error?.message ||
//           'Không thể tạo âm thanh. Vui lòng kiểm tra API key hoặc thử lại sau.',
//       );
//     }
//   }

//   private normalizeTravelText(text: string): string {
//     return `
// Bạn đang đọc một đoạn thuyết minh du lịch Việt Nam.
// Hãy đọc bằng giọng tự nhiên, rõ ràng, truyền cảm, phù hợp để giới thiệu địa điểm du lịch.

// Nội dung:
// ${text.trim()}
//     `;
//   }
//////////////////////////////////////////////////////////////////////////////////////////////////////
 async createSpeech(text: string, voice = 'banmai', speed = '0') {
    if (!text || text.trim().length < 3) {
      throw new BadRequestException('Văn bản phải có ít nhất 3 ký tự');
    }

    if (text.length > 5000) {
      throw new BadRequestException(
        'FPT.AI chỉ hỗ trợ tối đa 5.000 ký tự cho mỗi request. Vui lòng chia nhỏ văn bản.',
      );
    }

    if (!this.allowedVoices.includes(voice)) {
      throw new BadRequestException('Giọng đọc không hợp lệ');
    }

    if (!this.allowedSpeeds.includes(speed)) {
      throw new BadRequestException('Tốc độ đọc không hợp lệ');
    }

    const apiKey = process.env.FPT_TTS_API_KEY;

    if (!apiKey) {
      throw new InternalServerErrorException(
        'Thiếu FPT_TTS_API_KEY trong file .env',
      );
    }

    try {
      const response = await axios.post<FptTtsResponse>(
        this.fptApiUrl,
        text,
        {
          headers: {
            api_key: apiKey,
            voice,
            speed,
            format: 'mp3',
            'Content-Type': 'text/plain',
          },
        },
      );

      const data = response.data;

      if (data.error !== 0) {
        throw new BadRequestException(data.message || 'Tạo âm thanh thất bại');
      }

      return {
        message: 'Tạo âm thanh thành công',
        audioUrl: data.async,
        requestId: data.request_id,
        voice,
        speed,
        note: 'File âm thanh có thể cần vài giây để sẵn sàng.',
      };
    } catch (error: unknown) {
  if (error instanceof HttpException) {
    throw error;
  }

  if (axios.isAxiosError(error)) {
    console.error(
      'Lỗi FPT.AI TTS:',
      error.response?.data || error.message,
    );
  } else if (error instanceof Error) {
    console.error('Lỗi FPT.AI TTS:', error.message);
  } else {
    console.error('Lỗi FPT.AI TTS:', error);
  }

  throw new InternalServerErrorException(
    'Không thể tạo âm thanh từ FPT.AI',
  );
}
  }

async textToSpeech(data: {
    text: string;
    voice: string;
    speed: number;
  }): Promise<Buffer> {
    const token = this.configService.get<string>('VIETTEL_TTS_TOKEN')?.trim();
    const url = this.configService.get<string>('VIETTEL_TTS_URL')?.trim();

    if (!token || !url) {
      throw new InternalServerErrorException('Thiếu VIETTEL_TTS_TOKEN hoặc VIETTEL_TTS_URL trong file .env');
    }

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        text: data.text,
        token: token,
        voice: data.voice || 'hn-quynhanh',
        speed: data.speed || 1.0,
        tts_return_option: 3,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new InternalServerErrorException(
        `Lỗi gọi Viettel AI TTS: ${errorText}`,
      );
    }

    const arrayBuffer = await response.arrayBuffer();
    return Buffer.from(arrayBuffer);
  }


}
