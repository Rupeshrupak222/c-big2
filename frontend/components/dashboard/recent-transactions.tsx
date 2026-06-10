"use client"

import React, { useState } from 'react'
import { motion } from 'framer-motion'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Input } from '@/components/ui/input'
import { 
  Search, 
  Download, 
  Filter, 
  ArrowUpRight, 
  ArrowDownRight,
  MoreHorizontal,
  Eye
} from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { mockPayments } from '@/data/mock-data'
import { formatCurrency, formatDate, getInitials } from '@/lib/utils'

const statusColors = {
  paid: 'success',
  pending: 'warning',
  overdue: 'error',
  failed: 'error'
} as const

export function RecentTransactions() {
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')

  const filteredTransactions = mockPayments.filter(transaction => {
    const matchesSearch = transaction.student.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         transaction.course.title.toLowerCase().includes(searchQuery.toLowerCase())
    const matchesStatus = statusFilter === 'all' || transaction.status === statusFilter
    return matchesSearch && matchesStatus
  })

  return (
    <Card className="card-3d overflow-hidden">
      <CardHeader className="border-b border-gray-200/50 dark:border-gray-700/50 bg-gradient-to-r from-gray-50/80 via-white to-gray-50/80 dark:from-gray-800/80 dark:via-gray-900 dark:to-gray-800/80 shadow-premium">
        <div className="flex items-center justify-between">
          <CardTitle className="text-xl font-semibold flex items-center space-x-2">
            <span>Recent Transactions</span>
            <Badge variant="outline" className="ml-2 shadow-premium bg-gradient-to-r from-gray-100 to-gray-50 dark:from-gray-800 dark:to-gray-900">
              {filteredTransactions.length}
            </Badge>
          </CardTitle>
          
          <div className="flex items-center space-x-3">
            <Button variant="outline" size="sm" className="btn-3d">
              <Download className="h-4 w-4 mr-2" />
              Export
            </Button>
            <Button variant="outline" size="sm" className="btn-3d">
              <Filter className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Search and Filters */}
        <div className="flex items-center space-x-3 mt-4">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <Input
              placeholder="Search transactions..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 shadow-premium bg-gradient-to-r from-gray-50 to-white dark:from-gray-800 dark:to-gray-900"
            />
          </div>
          
          <div className="flex space-x-2">
            {['all', 'paid', 'pending', 'overdue'].map((status) => (
              <Badge
                key={status}
                variant={statusFilter === status ? "default" : "outline"}
                className={`cursor-pointer capitalize transition-all duration-200 ${
                  statusFilter === status 
                    ? 'shadow-3d bg-gradient-to-r from-primary to-purple-600 text-white' 
                    : 'shadow-premium hover:shadow-3d bg-gradient-to-r from-gray-100 to-gray-50 dark:from-gray-800 dark:to-gray-900'
                }`}
                onClick={() => setStatusFilter(status)}
              >
                {status}
              </Badge>
            ))}
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-0 bg-gradient-to-br from-white via-gray-50/20 to-white dark:from-gray-800 dark:via-gray-900/20 dark:to-gray-800">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gradient-to-r from-gray-100 via-gray-50 to-gray-100 dark:from-gray-800 dark:via-gray-900 dark:to-gray-800 shadow-premium">
              <tr>
                <th className="text-left py-3 px-6 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Transaction
                </th>
                <th className="text-left py-3 px-6 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Buyer
                </th>
                <th className="text-left py-3 px-6 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Product
                </th>
                <th className="text-left py-3 px-6 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Price
                </th>
                <th className="text-left py-3 px-6 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Status
                </th>
                <th className="text-right py-3 px-6 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200/50 dark:divide-gray-700/50">
              {filteredTransactions.map((transaction, index) => (
                <motion.tr
                  key={transaction.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.1 }}
                  className="hover:bg-gradient-to-r hover:from-gray-50 hover:to-white dark:hover:from-gray-800 dark:hover:to-gray-900 transition-all duration-200 hover:shadow-premium"
                >
                  <td className="py-4 px-6">
                    <div className="flex items-center space-x-3">
                      <div className={`p-2 rounded-lg shadow-premium ${
                        transaction.status === 'paid' 
                          ? 'bg-gradient-to-br from-green-100 to-emerald-50 dark:from-green-900/50 dark:to-emerald-900/50' 
                          : transaction.status === 'pending'
                          ? 'bg-gradient-to-br from-yellow-100 to-amber-50 dark:from-yellow-900/50 dark:to-amber-900/50'
                          : 'bg-gradient-to-br from-red-100 to-rose-50 dark:from-red-900/50 dark:to-rose-900/50'
                      }`}>
                        {transaction.status === 'paid' ? (
                          <ArrowDownRight className="h-4 w-4 text-green-600 dark:text-green-400" />
                        ) : (
                          <ArrowUpRight className="h-4 w-4 text-yellow-600 dark:text-yellow-400" />
                        )}
                      </div>
                      <div>
                        <p className="font-medium text-gray-900 dark:text-gray-100">
                          {transaction.transactionId}
                        </p>
                        <p className="text-sm text-gray-500 dark:text-gray-400">
                          {formatDate(transaction.dueDate)}
                        </p>
                      </div>
                    </div>
                  </td>

                  <td className="py-4 px-6">
                    <div className="flex items-center space-x-3">
                      <Avatar className="h-8 w-8 shadow-premium">
                        <AvatarImage src={transaction.student.avatar} />
                        <AvatarFallback className="text-xs bg-gradient-to-br from-primary/10 to-purple-500/10 text-primary shadow-premium">
                          {getInitials(transaction.student.name)}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="font-medium text-gray-900 dark:text-gray-100">
                          {transaction.student.name}
                        </p>
                        <p className="text-sm text-gray-500 dark:text-gray-400">
                          {transaction.student.email}
                        </p>
                      </div>
                    </div>
                  </td>

                  <td className="py-4 px-6">
                    <div>
                      <p className="font-medium text-gray-900 dark:text-gray-100">
                        {transaction.course.title}
                      </p>
                      <p className="text-sm text-gray-500 dark:text-gray-400 bg-gradient-to-r from-gray-100 to-gray-50 dark:from-gray-800 dark:to-gray-900 px-2 py-1 rounded shadow-premium inline-block">
                        {transaction.course.category}
                      </p>
                    </div>
                  </td>

                  <td className="py-4 px-6">
                    <p className="font-semibold text-gray-900 dark:text-gray-100">
                      {formatCurrency(transaction.amount)}
                    </p>
                    {transaction.paymentMethod && (
                      <p className="text-sm text-gray-500 dark:text-gray-400">
                        {transaction.paymentMethod}
                      </p>
                    )}
                  </td>

                  <td className="py-4 px-6">
                    <Badge 
                      variant={statusColors[transaction.status]}
                      className={`capitalize shadow-premium ${
                        transaction.status === 'paid' 
                          ? 'bg-gradient-to-r from-green-100 to-emerald-50 text-green-700 border-green-200 dark:from-green-900/20 dark:to-emerald-900/20 dark:text-green-400'
                          : transaction.status === 'pending'
                          ? 'bg-gradient-to-r from-yellow-100 to-amber-50 text-yellow-700 border-yellow-200 dark:from-yellow-900/20 dark:to-amber-900/20 dark:text-yellow-400'
                          : 'bg-gradient-to-r from-red-100 to-rose-50 text-red-600 border-red-200 dark:from-red-900/20 dark:to-rose-900/20 dark:text-red-400'
                      }`}
                    >
                      {transaction.status === 'paid' && transaction.paidDate && (
                        <span>Completed</span>
                      )}
                      {transaction.status === 'pending' && <span>On Process</span>}
                      {transaction.status === 'overdue' && <span>Pending</span>}
                    </Badge>
                  </td>

                  <td className="py-4 px-6 text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="sm" className="btn-3d">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="shadow-3d-xl bg-gradient-to-b from-white to-gray-50 dark:from-gray-800 dark:to-gray-900">
                        <DropdownMenuItem className="hover:bg-gradient-to-r hover:from-gray-50 hover:to-white dark:hover:from-gray-800 dark:hover:to-gray-900">
                          <Eye className="mr-2 h-4 w-4" />
                          View Details
                        </DropdownMenuItem>
                        <DropdownMenuItem className="hover:bg-gradient-to-r hover:from-gray-50 hover:to-white dark:hover:from-gray-800 dark:hover:to-gray-900">
                          <Download className="mr-2 h-4 w-4" />
                          Download Receipt
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </td>
                </motion.tr>
              ))}
            </tbody>
          </table>
        </div>
        
        {filteredTransactions.length === 0 && (
          <div className="text-center py-12">
            <div className="bg-gradient-to-r from-gray-100 to-gray-50 dark:from-gray-800 dark:to-gray-900 rounded-xl p-8 shadow-premium">
              <p className="text-gray-500 dark:text-gray-400">No transactions found</p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}