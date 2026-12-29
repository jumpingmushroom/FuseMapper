import { Link } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import { Card, CardBody } from '@/components/ui';

export function NotFoundPage() {
  return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <Card className="max-w-md w-full">
        <CardBody className="text-center py-12">
          <div className="inline-flex p-4 bg-amber-100 rounded-full mb-4">
            <AlertTriangle size={32} className="text-amber-500" />
          </div>
          <h1 className="text-4xl font-bold text-gray-900 mb-2">404</h1>
          <h2 className="text-lg font-semibold text-gray-700 mb-2">Page Not Found</h2>
          <p className="text-gray-500 mb-6">
            The page you're looking for doesn't exist or has been moved.
          </p>
          <Link to="/" className="btn-primary min-h-[44px]">
            Back to panels
          </Link>
        </CardBody>
      </Card>
    </div>
  );
}
