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
      <CardHeader className="border-b border-gray-200/50 dark:border-gray-700/50 bg-gradient-to-r from-gray-50/80 via-white to-gray-50/80 dark:from-gray-800/80 dark:via-gray-900 dark:to-gray-800/80">
        <div className="flex items-center justify-between">
          <CardTitle className="text-xl font-semibold flex items-center space-x-2">
            <span>Recent Transactions</span>
            <Badge variant="outline" className="ml-2 bg-gray-50">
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
              className="pl-10 bg-gradient-to-r from-gray-50 to-white dark:from-gray-800 dark:to-gray-900"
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
                    : 'shadow-premium hover:shadow-3d bg-gray-50'
                }`}
                onClick={() => setStatusFilter(status)}
              >
                {status}
              </Badge>
            ))}
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-0 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px]">
            <thead className="bg-gray-50">
              <tr>
                <th className="text-left py-3 px-4 text-xs font-medium text-gray-500 uppercase tracking-wider w-[18%]">
                  Transaction
                </th>
                <th className="text-left py-3 px-4 text-xs font-medium text-gray-500 uppercase tracking-wider w-[22%]">
                  Buyer
                </th>
                <th className="text-left py-3 px-4 text-xs font-medium text-gray-500 uppercase tracking-wider w-[20%]">
                  Product
                </th>
                <th className="text-left py-3 px-4 text-xs font-medium text-gray-500 uppercase tracking-wider w-[15%]">
                  Price
                </th>
                <th className="text-left py-3 px-4 text-xs font-medium text-gray-500 uppercase tracking-wider w-[12%]">
                  Status
                </th>
                <th className="text-right py-3 px-4 text-xs font-medium text-gray-500 uppercase tracking-wider w-[8%]">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredTransactions.map((transaction, index) => (
                <motion.tr
                  key={transaction.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.1 }}
                  className="hover:bg-gray-50 transition-colors"
                >
                  <td className="py-3 px-4">
                    <div className="flex items-center space-x-3">
                      <div className={`p-2 rounded-lg ${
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

                  <td className="py-3 px-4">
                    <div className="flex items-center space-x-3">
                      <Avatar className="h-8 w-8">
                        <AvatarImage src={transaction.student.avatar} />
                        <AvatarFallback className="text-xs bg-gradient-to-br from-primary/10 to-purple-500/10 text-primary">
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

                  <td className="py-3 px-4">
                    <div>
                      <p className="font-medium text-gray-900 dark:text-gray-100">
                        {transaction.course.title}
                      </p>
                      <p className="text-sm text-gray-500 dark:text-gray-400 bg-gray-50 px-2 py-1 rounded inline-block">
                        {transaction.course.category}
                      </p>
                    </div>
                  </td>

                  <td className="py-3 px-4">
                    <p className="font-semibold text-gray-900 dark:text-gray-100">
                      {formatCurrency(transaction.amount)}
                    </p>
                    {transaction.paymentMethod && (
                      <p className="text-sm text-gray-500 dark:text-gray-400">
                        {transaction.paymentMethod}
                      </p>
                    )}
                  </td>

                  <td className="py-3 px-4">
                    <Badge 
                      variant={statusColors[transaction.status]}
                      className={`capitalize ${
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

                  <td className="py-3 px-4 text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="sm" className="btn-3d">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="shadow-lg bg-white">
                        <DropdownMenuItem className="hover:bg-gray-50">
                          <Eye className="mr-2 h-4 w-4" />
                          View Details
                        </DropdownMenuItem>
                        <DropdownMenuItem className="hover:bg-gray-50">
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
            <div className="bg-gray-50 rounded-xl p-8">
              <p className="text-gray-500 dark:text-gray-400">No transactions found</p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

