import React from "react";
import { CheckCircle2, Cloud, X } from "lucide-react";
import type { AwsStatus } from "../types";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  awsStatus: AwsStatus | null;
}

export const AwsConnectionModal: React.FC<Props> = ({ isOpen, onClose, awsStatus }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Cloud className="h-5 w-5 text-[#B83B1D]" />
            <h3 className="text-lg font-bold text-[#231915]">Connect All 10 AWS Services</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-full p-1 text-[#6B564B] hover:bg-[#F8EFE6]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 rounded-2xl bg-[#FDF8F3] p-4 text-xs">
          <div className="font-bold text-[#231915]">Current Backend Status</div>
          <div className="mt-2 grid grid-cols-2 gap-2 text-[#5B463B]">
            <div>Mode: <strong>{awsStatus?.mode ?? "mock"}</strong></div>
            <div>Region: <strong>{awsStatus?.aws_region ?? "us-east-1"}</strong></div>
            <div>S3 Bucket: <strong>{awsStatus?.s3_bucket_name ?? "andaaz-se-kitchen-media"}</strong></div>
            <div>DynamoDB: <strong>{awsStatus?.dynamodb_table_name ?? "andaaz-se-recipes"}</strong></div>
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {(awsStatus?.services ?? [
              "Amazon S3",
              "Amazon Transcribe",
              "Amazon Rekognition",
              "Strands Agents",
              "Amazon Bedrock",
              "Amazon DynamoDB",
              "Amazon Polly",
              "Amazon Translate",
              "Amazon SNS",
            ]).map((s) => (
              <span
                key={s}
                className="rounded-md bg-white px-2 py-0.5 text-[10px] font-semibold text-[#2E6F40]"
              >
                {s}
              </span>
            ))}
          </div>
        </div>

        <ol className="mt-4 space-y-3 text-xs leading-relaxed text-[#4A3830]">
          <li className="flex gap-2">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#2E6F40]" />
            <span>
              <strong>Step 1:</strong> Create an IAM User (<code>andaaz-se-dev</code>) in{" "}
              <code>us-east-1</code> with S3, Transcribe, Bedrock, Rekognition, DynamoDB, Polly,
              Translate &amp; SNS policies, then generate Access Keys.
            </span>
          </li>
          <li className="flex gap-2">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#2E6F40]" />
            <span>
              <strong>Step 2:</strong> Paste your Access Key, Secret Key, and unique{" "}
              <code>S3_BUCKET_NAME</code> in <code>.env</code>.
            </span>
          </li>
          <li className="flex gap-2">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#2E6F40]" />
            <span>
              <strong>Step 3 (1 Command!):</strong> Run{" "}
              <code>uv run --directory backend python ../infra/setup_aws_resources.py</code> — this
              automatically creates your S3 Bucket + CORS, DynamoDB Table, and SNS Topic!
            </span>
          </li>
          <li className="flex gap-2">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#2E6F40]" />
            <span>
              <strong>Step 4:</strong> Run <code>uv run --directory backend python check_aws.py</code>,
              set <code>USE_MOCK_AWS=false</code> in <code>.env</code>, and restart FastAPI!
            </span>
          </li>
        </ol>
      </div>
    </div>
  );
};
