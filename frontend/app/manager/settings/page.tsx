'use client'

import React from 'react'
import { motion } from 'framer-motion'
import { Settings, User } from 'lucide-react'

export default function ManagerSettingsPage() {
  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6">
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Settings</h1>
        <p className="text-sm text-gray-500 mt-1">Manage your manager portal preferences</p>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-8 text-center"
      >
        <div className="w-16 h-16 rounded-2xl bg-orange-50 dark:bg-orange-900/20 flex items-center justify-center mx-auto mb-4">
          <Settings className="w-8 h-8 text-orange-500" />
        </div>
        <h2 className="text-lg font-bold text-gray-900 dark:text-white mb-2">Settings</h2>
        <p className="text-sm text-gray-500 max-w-md mx-auto">
          Manager settings will be available here. Contact your administrator for account changes.
        </p>
      </motion.div>
    </div>
  )
}
