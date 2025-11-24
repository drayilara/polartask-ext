import React from 'react';
import { X, Check, Shield, Users, Zap, Sparkles, Crown } from 'lucide-react';

const ImprovedUpgradeModal = () => {
  const features = [
    { icon: Users, text: "Full write access for all team members", highlight: true },
    { icon: Zap, text: "Unlimited projects and workspaces", highlight: false },
    { icon: Shield, text: "Add unlimited team members", highlight: false },
    { icon: Crown, text: "Priority support", highlight: false },
  ];

  return (
    <div className="min-h-screen bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl overflow-hidden">
        {/* Header with gradient */}
        <div className="relative bg-gradient-to-br from-blue-600 via-indigo-600 to-purple-600 px-6 py-8 text-center">
          <button className="absolute top-4 right-4 text-white/80 hover:text-white transition-colors">
            <X className="w-5 h-5" />
          </button>
          
          <div className="flex justify-center mb-4">
            <div className="w-16 h-16 bg-white/20 backdrop-blur-sm rounded-2xl flex items-center justify-center">
              <Crown className="w-8 h-8 text-white" />
            </div>
          </div>
          
          <h2 className="text-2xl font-bold text-white mb-2">
            Unlock Full Collaboration
          </h2>
          <p className="text-blue-100 text-sm">
            Your workspace has <span className="font-semibold text-white">2 members</span> on the free plan
          </p>
        </div>

        {/* Content */}
        <div className="px-6 py-6">
          {/* Value Proposition */}
          <div className="bg-gradient-to-br from-amber-50 to-orange-50 border border-amber-200 rounded-xl p-4 mb-6">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 bg-amber-400 rounded-lg flex items-center justify-center flex-shrink-0">
                <Sparkles className="w-5 h-5 text-white" />
              </div>
              <div>
                <p className="text-sm font-semibold text-gray-900 mb-1">
                  Turn emails into tasks faster with your team
                </p>
                <p className="text-xs text-gray-600">
                  Right now, only you can create and edit tasks. Upgrade to let your entire team collaborate in real-time.
                </p>
              </div>
            </div>
          </div>

          {/* Features */}
          <div className="space-y-3 mb-6">
            {features.map((feature, index) => {
              const Icon = feature.icon;
              return (
                <div
                  key={index}
                  className={`flex items-start gap-3 p-3 rounded-xl transition-all ${
                    feature.highlight
                      ? 'bg-blue-50 border-2 border-blue-200'
                      : 'bg-gray-50 border border-gray-100'
                  }`}
                >
                  <div className={`w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 ${
                    feature.highlight ? 'bg-blue-600' : 'bg-gray-400'
                  }`}>
                    <Check className="w-3 h-3 text-white" />
                  </div>
                  <div className="flex-1 flex items-center gap-2">
                    <Icon className={`w-4 h-4 ${feature.highlight ? 'text-blue-600' : 'text-gray-500'}`} />
                    <span className={`text-sm ${feature.highlight ? 'font-semibold text-gray-900' : 'text-gray-700'}`}>
                      {feature.text}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pricing Card */}
          <div className="bg-gradient-to-br from-blue-600 to-indigo-700 rounded-xl p-5 mb-6 text-center">
            <div className="flex items-baseline justify-center gap-2 mb-2">
              <span className="text-5xl font-bold text-white">$9</span>
              <span className="text-blue-100 text-sm">per member/month</span>
            </div>
            <div className="flex items-center justify-center gap-2">
              <div className="flex -space-x-2">
                <div className="w-6 h-6 bg-white/30 rounded-full border-2 border-blue-600"></div>
                <div className="w-6 h-6 bg-white/30 rounded-full border-2 border-blue-600"></div>
              </div>
              <span className="text-xs text-blue-100">
                $18/month for your team of 2
              </span>
            </div>
          </div>

          {/* CTA Buttons */}
          <div className="space-y-3">
            <button className="w-full px-6 py-4 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-semibold rounded-xl transition-all shadow-lg hover:shadow-xl transform hover:scale-[1.02] flex items-center justify-center gap-2">
              <Crown className="w-5 h-5" />
              Upgrade to PolarTask Plus
            </button>
            
            <button className="w-full text-sm text-gray-500 hover:text-gray-700 py-2 transition-colors">
              Continue in Read-Only
            </button>
          </div>

          {/* Trust Badge */}
          <div className="mt-6 pt-5 border-t border-gray-100 flex items-center justify-center gap-2 text-xs text-gray-500">
            <Shield className="w-4 h-4" />
            <span>Cancel anytime • No credit card required for trial</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ImprovedUpgradeModal;