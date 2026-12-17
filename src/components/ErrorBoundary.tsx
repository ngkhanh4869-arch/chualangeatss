import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'Đã xảy ra sự cố ngoài ý muốn.',
    };
  }

  render() {
    if (this.state.hasError) {
      let friendlyMessage =
        'Hệ thống vừa gặp lỗi khi đồng bộ dữ liệu. Vui lòng tải lại trang để tiếp tục tra cứu quán ăn Chùa Láng.';

      if (this.state.message.includes('Missing or insufficient permissions')) {
        friendlyMessage =
          'Thao tác chưa được cấp quyền hoặc phiên đăng nhập cần được làm mới. Vui lòng đăng nhập lại bằng Google.';
      }

      return (
        <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E5DFD7] rounded-xl p-6 text-center space-y-4">
            <div className="mx-auto w-12 h-12 rounded-xl bg-[#EE3E2B]/10 text-[#EE3E2B] flex items-center justify-center">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-bold text-[#1C1917]">
              Không thể hiển thị nội dung
            </h2>
            <p className="text-sm text-[#57534E] leading-relaxed">
              {friendlyMessage}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-[#EE3E2B] text-white text-sm font-semibold rounded-lg hover:bg-[#D63322] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Tải lại trang</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
